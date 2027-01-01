import dayjs from "dayjs";
import { z } from "zod";
import { Router } from "express";
import {
  model,
  models,
  validators,
  name,
  amount,
  flag,
  date,
  id,
  list,
  one,
  write,
  today,
  type Row,
} from "../../db.js";
import { transaction } from "./models.js";
import { filter, summary } from "./service.js";
model(
  "budgets",
  "personal_budgets",
  z.object({
    name,
    category: id.or(z.literal("")).default(""),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[012])$/),
    amount,
    repeat: flag,
    warning: z.coerce.number().int().min(1).max(100).default(80),
  }),
  { month: 1, category: 1 },
);
model(
  "recurring",
  "personal_recurring_transactions",
  transaction.extend({
    type: z.enum(["Income", "Expense"]),
    frequency: z.enum(["Daily", "Weekly", "28 days", "Monthly", "Yearly"]),
    end: date.or(z.literal("")).default(""),
    confirm: flag,
    paused: flag,
    count: z.number().int().nonnegative().default(0),
  }),
);
export function budgets(month: string, plans: Row[], rows: Row[]): Row[] {
  const seen = new Set();
  return plans
    .filter((b) => b.month <= month)
    .sort((a, b) => b.month.localeCompare(a.month))
    .filter((b) => {
      if (seen.has(b.category)) return false;
      seen.add(b.category);
      return b.month === month || b.repeat;
    })
    .map((b) => {
      const spent = summary(
        rows.filter(
          (t) =>
            t.date.startsWith(month) &&
            (!b.category || b.category === t.category),
        ),
      ).expense;
      return {
        ...b,
        spent,
        remaining: b.amount - spent,
        percent: Math.floor((spent * 100) / b.amount),
      };
    });
}
export function due(s: Row) {
  const step = s.frequency === "28 days" ? 28 : 1;
  const unit =
    (
      {
        Daily: "day",
        Weekly: "week",
        Monthly: "month",
        Yearly: "year",
      } as const
    )[s.frequency as "Daily"] || "day";
  return dayjs(s.date)
    .add(s.count * step, unit)
    .format("YYYY-MM-DD");
}
export async function processDue(key?: string) {
  for (const s of await list(
    "recurring",
    key ? { _id: key } : { paused: false, confirm: false },
  )) {
    for (let i = 0; i < (key ? 1 : 366); i++) {
      if (s.paused || due(s) > today() || (s.end && due(s) > s.end)) break;
      const advanced = await write("schedule", s._id, async () => {
        const current = await models.recurring.updateOne(
          { _id: s._id, count: s.count, paused: false, updatedAt: s.updatedAt },
          { $inc: { count: 1 } },
        );
        if (!current.modifiedCount) return false;
        const stamp = due(s);
        await models.transactions.updateOne(
          { occurrence: s._id + "/" + stamp },
          { $setOnInsert: { ...transaction.parse(s), date: stamp } },
          { upsert: true },
        );
        return true;
      });
      if (!advanced) break;
      Object.assign(s, await one("recurring", s._id));
    }
  }
}
export const planning = Router();
planning.post("/recurring/:id/confirm", async (req, r) => {
  await processDue(id.parse(req.params.id));
  r.json({ ok: true });
});
planning.post("/budgets/copy", async (req, r) => {
  const month = validators.budgets.shape.month.parse(req.body.month);
  await write("copy budgets", month, async () => {
    const plans = await list("budgets");
    for (const b of budgets(
      dayjs(month + "-01")
        .subtract(1, "month")
        .format("YYYY-MM"),
      plans,
      [],
    )) {
      if (!plans.some((x) => x.month === month && x.category === b.category))
        await models.budgets.create(validators.budgets.parse({ ...b, month }));
    }
  });
  r.json({ ok: true });
});
planning.get("/export", async (req, r) => {
  // Only push scalar predicates into Mongo. Keep the shared filter for search,
  // sorting and exact parity with the transaction history.
  const { from, to, category, account } = req.query;
  const match: Row = {};
  if (typeof from === "string" && from) match.date = { $gte: from };
  if (typeof to === "string" && to) match.date = { ...match.date, $lte: to };
  if (typeof category === "string" && category) match.category = category;
  if (typeof account === "string" && account)
    match.$or = [{ account }, { destination: account }];
  const [{ default: ExcelJS }, transactions, accounts, categories] =
    await Promise.all([
      import("exceljs"),
      list("transactions", match),
      models.accounts.find({}, "name").lean<Row[]>(),
      models.categories.find({}, "name").lean<Row[]>(),
    ]);
  const rows = filter(transactions, req.query),
    totals = summary(rows);
  const names = new Map(
    [...accounts, ...categories].map((x) => [x._id, x.name]),
  );
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet("Personal");
  sheet.addRow([
    "Date",
    "Time",
    "Title",
    "Type",
    "INR",
    "Account",
    "Destination",
    "Category",
    "Subcategory",
    "Method",
    "Notes",
  ]);
  for (const t of rows)
    sheet.addRow(
      [
        t.date,
        t.time,
        t.title,
        t.type,
        t.amount / 100,
        names.get(t.account),
        names.get(t.destination),
        names.get(t.category),
        t.subcategory,
        t.method,
        t.notes,
      ].map((v) =>
        typeof v === "string" && /^[\s=+@-]/.test(v) ? "'" + v : v,
      ),
    );
  for (const [k, v] of Object.entries(totals))
    sheet.addRow(["", "", "", k, v / 100]);
  sheet.getColumn(5).numFmt = "0.00";
  sheet.columns.forEach((c) => (c.width = 20));
  const csv = req.query.format === "csv";
  r.attachment("personal." + (csv ? "csv" : "xlsx")).send(
    Buffer.from(await (csv ? book.csv : book.xlsx).writeBuffer()),
  );
});
