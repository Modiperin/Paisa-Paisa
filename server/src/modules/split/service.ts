import "./models.js";
import { allocate, calculate } from "./engine.js";
import {
  list,
  one,
  total,
  ensure,
  models,
  uuid,
  validators,
  type Row,
} from "../../db.js";
export async function ledger(groupId: string) {
  const q = { groupId };
  const [group, members, expenses, settlements] = await Promise.all([
    one("groups", groupId),
    list("members", q),
    list("expenses", q),
    list("settlements", q),
  ]);
  return assembleLedger(group, members, expenses, settlements);
}

export function assembleLedger(
  group: Row,
  members: Row[],
  expenses: Row[],
  settlements: Row[],
) {
  return {
    group,
    members,
    expenses,
    settlements,
    total: total(expenses),
    ...calculate(members, expenses, settlements),
  };
}
export async function validate(k: string, row: Row, old?: Row, remove = false) {
  if (k === "groups") {
    if (remove) {
      for (const key of ["expenses", "settlements", "members", "logs"])
        if (models[key]) await models[key].deleteMany({ groupId: row._id });
    } else if (!old) {
      row.me = uuid();
      await models.members.create({
        ...validators.members.parse({ name: "Me", groupId: row._id }),
        _id: row.me,
      });
    } else
      ensure(
        !(await one("members", row.me, { groupId: row._id })).archived,
        "Choose an active participant",
      );
    ensure(!row.end || row.end >= row.date, "Invalid group dates");
    return;
  }
  const q = { groupId: row.groupId };
  const g = await models.groups
    .findOneAndUpdate({ _id: row.groupId }, { $set: { updatedAt: new Date() } })
    .select("me")
    .lean<Row>();
  ensure(g, "Record not found", 404);
  if (k === "members") {
    if (remove || row.archived)
      ensure(g.me !== row._id, "Choose another participant as me first");
    if (remove)
      ensure(
        !(await models.expenses.exists({
          ...q,
          $or: [{ "payers.id": row._id }, { "splits.id": row._id }],
        })) &&
          !(await models.settlements.exists({
            ...q,
            $or: [{ sender: row._id }, { receiver: row._id }],
          })),
        "Archive this participant to preserve history",
      );
    return;
  }
  if (remove) return;
  const members = await models.members.find(q, "_id archived").lean<Row[]>();
  if (k === "expenses") {
    for (const key of ["payers", "splits"]) {
      const ids = row[key].map((p: Row) => p.id);
      ensure(
        new Set(ids).size === ids.length &&
          ids.every((id: string) =>
            members.some(
              (m) =>
                m._id === id &&
                (!m.archived || old?.[key].some((p: Row) => p.id === id)),
            ),
          ),
        "Invalid or duplicate participant",
      );
    }
    ensure(total(row.payers) === row.amount, "Payers must fund the total");
    try {
      row.splits = allocate(row.amount, row.method, row.splits);
    } catch (e) {
      ensure(false, (e as Error).message);
    }
  } else
    ensure(
      row.sender !== row.receiver &&
        [row.sender, row.receiver].every((id) =>
          members.some((m) => m._id === id),
        ),
      "Choose two different group members",
    );
}
