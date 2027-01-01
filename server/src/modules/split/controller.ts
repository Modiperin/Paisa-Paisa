import type { RequestHandler } from "express";
import { id, list, models, today, type Row } from "../../db.js";
import { assembleLedger, ledger } from "./service.js";

function byGroup(rows: Row[]) {
  const buckets = new Map<string, Row[]>();
  for (const row of rows) {
    const bucket = buckets.get(row.groupId) ?? [];
    bucket.push(row);
    buckets.set(row.groupId, bucket);
  }
  return (key: string) => buckets.get(key) ?? [];
}

export const overview: RequestHandler = async (req, r) => {
  if (req.query.groupId !== undefined) {
    const group = await ledger(id.parse(req.query.groupId)).catch((error) => {
      if (error.status !== 404) throw error;
      return undefined; // The open group may have just been deleted.
    });
    r.json({ groups: group ? [group] : [], today: today() });
    return;
  }
  const compact = req.query.view === "summary";
  const read = (collection: string, fields: string) =>
    compact
      ? models[collection].find({}, fields).lean<Row[]>()
      : list(collection);
  const [all, members, expenses, settlements] = await Promise.all([
    read("groups", "name icon archived me updatedAt"),
    read("members", "groupId name").then(byGroup),
    read("expenses", "groupId title date amount payers splits").then(byGroup),
    read("settlements", "groupId sender receiver amount").then(byGroup),
  ]);
  const ledgers = all
    .sort((a, b) => +b.updatedAt - +a.updatedAt)
    .map((g) =>
      assembleLedger(g, members(g._id), expenses(g._id), settlements(g._id)),
    );
  if (!compact) {
    r.json({ groups: ledgers, today: today() });
    return;
  }
  const groups = ledgers.map(
    ({ group, members, total, suggestions, balances }) => ({
      group,
      total,
      memberCount: members.length,
      pending: suggestions.length,
      net: balances.find((b) => b.id === group.me)!.net,
    }),
  );
  const recent = ledgers
    .filter((x) => !x.group.archived)
    .flatMap((x) =>
      x.expenses.map(({ _id, groupId, date, title, amount }) => ({
        _id,
        groupId,
        date,
        title,
        amount,
        group: x.group.name,
      })),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  r.json({ groups, recent, today: today() });
};
