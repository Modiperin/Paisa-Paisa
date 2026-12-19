import { z } from "zod";
import {
  models,
  validators,
  list,
  id,
  ensure,
  write,
  total,
  type Row,
} from "../../db.js";
import { settings, checkFile } from "./profile.js";
import { allocate } from "../split/engine.js";
const personal = [
  "accounts",
  "categories",
  "transactions",
  "budgets",
  "recurring",
];
const split = ["groups", "members", "expenses", "settlements", "logs"];
const scope = z.enum(["personal", "split", "all"]);
function keys(s: string) {
  return [
    ...(s === "split" ? [] : personal),
    ...(s === "personal" ? [] : split),
    ...(s === "all" ? ["profile", "settings", "audit"] : []),
    "files",
  ];
}
function referenced(data: Row) {
  return new Set(
    ["transactions", "expenses", "settlements", "recurring", "profile"].flatMap(
      (k) =>
        (data[k] || []).map((x: Row) => x.receipt || x.image).filter(Boolean),
    ),
  );
}
settings.get("/backup", async (req, r) => {
  const s = scope.parse(req.query.scope),
    data: Row = {};
  for (const key of keys(s))
    data[key] = await list(
      key,
      key === "files" && s !== "all"
        ? { _id: { $in: [...referenced(data)] } }
        : {},
    );
  r.attachment("paisa-" + s + ".json").json({ version: 1, scope: s, data });
});
function validate(data: Record<string, Row[]>) {
  const has = (key: string, value: string, group?: string) =>
    data[key].find((x) => x._id === value && (!group || x.groupId === group));
  for (const key of referenced(data))
    ensure(has("files", key), "Missing attachment");
  for (const file of data.files) checkFile(file.content, file.mime);
  for (const t of [...(data.transactions || []), ...(data.recurring || [])]) {
    ensure(has("accounts", t.account));
    if (t.type === "Transfer")
      ensure(
        t.destination !== t.account &&
          has("accounts", t.destination) &&
          !t.category,
      );
    else
      ensure(has("categories", t.category)?.type === t.type && !t.destination);
  }
  for (const b of data.budgets || [])
    if (b.category) ensure(has("categories", b.category)?.type === "Expense");
  for (const g of data.groups || []) ensure(has("members", g.me, g._id));
  for (const k of split.slice(1))
    for (const row of data[k] || []) ensure(has("groups", row.groupId));
  for (const s of data.settlements || [])
    ensure(
      s.sender !== s.receiver &&
        has("members", s.sender, s.groupId) &&
        has("members", s.receiver, s.groupId),
    );
  for (const e of data.expenses || []) {
    for (const parts of [e.splits, e.payers])
      ensure(
        parts.every((p: Row) => has("members", p.id, e.groupId)) &&
          new Set(parts.map((p: Row) => p.id)).size === parts.length,
      );
    ensure(total(e.payers) === e.amount);
    try {
      const exact = allocate(e.amount, e.method, e.splits);
      ensure(exact.every((p, i) => p.amount === e.splits[i].amount));
    } catch {
      ensure(false, "Invalid split");
    }
  }
  for (const k of ["profile", "settings"])
    ensure((data[k]?.length || 0) <= 1, "Duplicate settings");
}
settings.post("/backup", async (req, r) => {
  const { content, mode, confirm } = z
    .object({
      content: z.object({
        version: z.literal(1),
        scope,
        data: z.record(z.array(z.unknown())),
      }),
      mode: z.enum(["merge", "replace"]).optional(),
      confirm: z.boolean().optional(),
    })
    .parse(req.body);
  const data: Record<string, Row[]> = {};
  for (const key of keys(content.scope)) {
    const rows = content.data[key];
    ensure(Array.isArray(rows), "Missing collection " + key);
    data[key] = rows.map((row) =>
      validators[key]
        .extend({
          _id: id,
          createdAt: z.string().datetime(),
          updatedAt: z.string().datetime(),
        })
        .parse(row),
    );
    ensure(
      new Set(data[key].map((x) => x._id)).size === rows.length,
      "Duplicate ID",
    );
  }
  validate(data);
  const counts = Object.fromEntries(
    Object.entries(data).map(([k, x]) => [k, x.length]),
  );
  if (confirm && mode)
    await write("restore", content.scope, async () => {
      for (const [key, rows] of Object.entries(data)) {
        const replace =
          mode === "replace" &&
          (key !== "files" || content.scope === "all") &&
          key !== "audit";
        if (replace) await models[key].deleteMany({});
        const existing = await list(key);
        const ids = new Set(existing.map((x) => x._id));
        const add = rows.filter((x) => !ids.has(x._id));
        if (add.length) await models[key].insertMany(add);
        data[key] = [...existing, ...add];
      }
      validate(data);
    });
  r.json(counts);
});
