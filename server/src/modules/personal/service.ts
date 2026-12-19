import { ensure, list, models, one, total, today, type Row } from "../../db.js";
import "./models.js";
import { createHash } from "node:crypto";
export async function seed() {
  if (await models.categories.exists({})) return;
  const categories = [];
  for (const [type, names] of Object.entries({
    Income: "Salary,Stipend,Freelance,Business,Allowance,Gifts,Interest,Others",
    Expense:
      "Food & Drinks,Groceries,Transportation,Fuel,Rent,Utilities,Shopping,Education,Healthcare,Entertainment,Travel,Mobile Recharge,Subscriptions,Others",
  }))
    for (const name of names.split(",")) {
      // Concurrent cold starts must agree on each default category ID.
      const hex = createHash("sha256")
        .update(type + "/" + name)
        .digest("hex");
      const _id = [
        hex.slice(0, 8),
        hex.slice(8, 12),
        "4" + hex.slice(13, 16),
        "8" + hex.slice(17, 20),
        hex.slice(20, 32),
      ].join("-");
      categories.push({
        updateOne: {
          filter: { _id },
          upsert: true,
          update: {
            $setOnInsert: {
              type,
              name,
              archived: false,
              icon: type === "Income" ? "↗" : "↘",
              color: "#047857",
            },
          },
        },
      });
    }
  await models.categories.bulkWrite(categories);
}
export async function validate(k: string, row: Row, old?: Row, remove = false) {
  if (["accounts", "categories"].includes(k)) {
    if (remove || (old && old.type !== row.type))
      for (const key of ["transactions", "recurring", "budgets"])
        if (models[key])
          ensure(
            !(await models[key].exists({
              $or: [
                { account: row._id },
                { destination: row._id },
                { category: row._id },
              ],
            })),
            "In use. Archive instead.",
          );
    return;
  }
  if (remove) return;
  if (k === "recurring") {
    row.count = old?.count || 0;
    ensure(!row.end || row.end >= row.date, "Invalid end date");
  }
  const ref = async (key: string, field: string) => {
    const item = await one(key, row[field]);
    ensure(!item.archived || old?.[field] === item._id, "Archived selection");
    await models[key].updateOne(
      { _id: item._id },
      { $set: { updatedAt: new Date() } },
    );
    return item;
  };
  if (k === "budgets") {
    if (row.category)
      ensure((await ref("categories", "category")).type === "Expense");
    return;
  }
  if (k === "transactions") {
    if (old?.occurrence) row.occurrence = old.occurrence;
    else delete row.occurrence;
  }
  await ref("accounts", "account");
  if (row.type === "Transfer") {
    row.subcategory = "";
    ensure(row.account !== row.destination, "Choose different accounts");
    await ref("accounts", "destination");
    row.category = "";
  } else {
    ensure(
      (await ref("categories", "category")).type === row.type,
      "Wrong category",
    );
    row.destination = "";
  }
}
export function summary(rows: Row[]) {
  const income = total(rows.filter((x) => x.type === "Income")),
    expense = total(rows.filter((x) => x.type === "Expense"));
  return { income, expense, net: income - expense };
}
export function balance(a: Row, rows: Row[]) {
  return rows.reduce(
    (n, t) =>
      n +
      (t.destination === a._id
        ? t.amount
        : t.account === a._id
          ? t.type === "Income"
            ? t.amount
            : -t.amount
          : 0),
    a.type === "Credit card" ? -a.opening : a.opening,
  );
}
export function filter(rows: Row[], q: Row) {
  return rows
    .filter(
      (t) =>
        (!q.from || t.date >= q.from) &&
        (!q.to || t.date <= q.to) &&
        (!q.type || t.type === q.type) &&
        (!q.account || [t.account, t.destination].includes(q.account)) &&
        (!q.category || t.category === q.category) &&
        (!q.search ||
          [t.title, t.notes]
            .join(" ")
            .toLowerCase()
            .includes(String(q.search).toLowerCase())) &&
        (!q.min || t.amount >= Number(q.min)) &&
        (!q.max || t.amount <= Number(q.max)),
    )
    .sort((a, b) =>
      q.sort === "Amount"
        ? b.amount - a.amount
        : (b.date + b.time).localeCompare(a.date + a.time),
    );
}
export async function dashboard(q: Row) {
  const all = await list("transactions"),
    transactions = filter(all, q);
  const accounts = (await list("accounts")).map((a) => ({
    ...a,
    balance: balance(a, all),
  }));
  const calendar: Row = {};
  for (const t of transactions) {
    const d = (calendar[t.date] ??= { income: 0, expense: 0 });
    if (t.type !== "Transfer") d[t.type.toLowerCase()] += t.amount;
  }
  return {
    today: today(),
    accounts,
    categories: await list("categories"),
    transactions,
    calendar,
    ...summary(transactions),
  };
}
