import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Router } from "express";
mongoose.set("transactionAsyncLocalStorage", true);
export const id = z.string().uuid(),
  name = z.string().trim().min(1).max(150),
  note = z.string().max(2000).default(""),
  amount = z.number().int().positive().max(1e12),
  date = z.string().date(),
  flag = z.boolean().default(false);
export const uuid = () => randomUUID();
export type Row = Record<string, any>;
export const models: Record<string, mongoose.Model<any>> = {};
export const validators: Record<string, z.AnyZodObject> = {};
export function model(
  key: string,
  collection: string,
  validator: z.AnyZodObject,
  index?: Record<string, 1>,
  readIndexes: Record<string, 1 | -1>[] = [],
) {
  validators[key] = validator;
  const fields: Row = { _id: { type: String, default: uuid } };
  for (const [k, t] of Object.entries(validator.shape)) {
    const type = t as z.ZodTypeAny;
    fields[k] = {
      type:
        type instanceof z.ZodNumber
          ? Number
          : type instanceof z.ZodString || type instanceof z.ZodEnum
            ? String
            : mongoose.Schema.Types.Mixed,
      required: !type.isOptional(),
      ...(type instanceof z.ZodEnum ? { enum: type.options } : {}),
    };
  }
  const schema = new mongoose.Schema(fields, {
    timestamps: true,
    versionKey: false,
  });
  if (fields.groupId) schema.index({ groupId: 1 });
  if (fields.date) schema.index({ date: -1 });
  for (const keys of readIndexes) schema.index(keys);
  if (index) schema.index(index, { unique: true, sparse: true });
  models[key] = mongoose.model(collection, schema, collection);
}
export function ensure(
  value: unknown,
  msg = "Invalid reference",
  status = 400,
): asserts value {
  if (!value) throw Object.assign(Error(msg), { status, publicMessage: msg });
}
export const list = async (k: string, q: Row = {}): Promise<Row[]> =>
  models[k].find(q).lean() as any;
export async function one(k: string, key: string, q: Row = {}) {
  const [row] = await list(k, { ...q, _id: id.parse(key) });
  ensure(row, "Record not found", 404);
  return row;
}
model("audit", "audit_logs", z.object({ action: name, record: z.string() }));
export async function write<T>(
  action: string,
  record: string,
  fn: () => Promise<T>,
) {
  return mongoose.connection.transaction(async () => {
    await models.audit.create({ action, record });
    return fn();
  });
}
export function crud(
  router: Router,
  path: string,
  k: string,
  validate: (row: Row, old?: Row, remove?: boolean) => Promise<void>,
  group = false,
) {
  router.get(path, async (req, r) => {
    r.json(
      await list(k, group ? { groupId: id.parse(req.params.groupId) } : {}),
    );
  });
  router.route(path + "/:key").get(async (req, r) => {
    r.json(
      await one(
        k,
        id.parse(req.params.key),
        group ? { groupId: id.parse(req.params.groupId) } : {},
      ),
    );
  });
  for (const method of ["post", "patch", "delete"] as const)
    router[method](
      path + (method === "post" ? "" : "/:key"),
      async (req, r) => {
        const scope = group ? { groupId: id.parse(req.params.groupId) } : {};
        const key = method === "post" ? uuid() : id.parse(req.params.key);
        const data = await write(method + " " + k, key, async () => {
          const old = method === "post" ? undefined : await one(k, key, scope);
          const row: Row = {
            ...validators[k].parse({ ...old, ...req.body, ...scope }),
            _id: key,
          };
          if (row.receipt && method !== "delete")
            await one("files", row.receipt);
          await validate(row, old, method === "delete");
          if (method === "delete") {
            await models[k].deleteOne({ _id: key });
            return { ok: true };
          }
          if (!old) return models[k].create(row);
          return models[k].findOneAndReplace(
            { _id: key },
            { ...row, createdAt: old.createdAt },
            { new: true, runValidators: true },
          );
        });
        r.status(method === "post" ? 201 : 200).json(data);
      },
    );
}
export const total = (rows: Row[], field = "amount") => {
  const n = rows.reduce((a, b) => a + b[field], 0);
  ensure(Number.isSafeInteger(n), "Amount outside safe range");
  return n;
};
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
  }).format(new Date());
