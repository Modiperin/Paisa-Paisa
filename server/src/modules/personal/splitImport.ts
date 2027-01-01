import { Router } from "express";
import { z } from "zod";
import {
  date,
  ensure,
  id,
  models,
  one,
  uuid,
  write,
  type Row,
} from "../../db.js";
import { transaction } from "./models.js";
import { validate } from "./service.js";

export const splitImport = Router();
const choices = z.object({ category: id, account: id }).strict();

splitImport.get("/split-imports/:groupId", async (req, res) => {
  const prefix = "split/" + id.parse(req.params.groupId) + "/";
  const [accounts, categories, copied] = await Promise.all([
    models.accounts.find({ archived: false }, "name type").lean(),
    models.categories.find({ archived: false, type: "Expense" }, "name").lean(),
    models.transactions.distinct("occurrence", {
      occurrence: new RegExp("^" + prefix),
    }),
  ]);
  res.json({
    accounts,
    categories,
    imported: copied.map((key) => key.slice(prefix.length)),
  });
});

splitImport.post(
  "/split-imports/:groupId/settlements/:paymentId",
  async (req, res) => {
    const selection = choices.extend({ date }).parse(req.body);
    const key = uuid();
    const result = await write("import settlement payment", key, async () => {
      const group = await one("groups", req.params.groupId);
      const payment = await one("settlements", req.params.paymentId, {
        groupId: group._id,
        sender: group.me,
      });
      const receiver = await one("members", payment.receiver, {
        groupId: group._id,
      });
      const account = await one("accounts", selection.account);
      ensure(account.type === "Bank account", "Choose a bank account");
      const row = transaction.parse({
        ...selection,
        type: "Expense",
        title: ("Settlement to " + receiver.name).slice(0, 150),
        notes: group.name,
        amount: payment.amount,
        method: payment.method,
      });
      await validate("transactions", row);
      return models.transactions.create({
        ...row,
        _id: key,
        occurrence: "split/" + group._id + "/settlements/" + payment._id,
      });
    });
    res.status(201).json(result);
  },
);

splitImport.post("/split-imports/:groupId/:expenseId", async (req, res) => {
  const selection = choices.parse(req.body);
  const key = uuid();
  const result = await write("import split expense", key, async () => {
    const group = await one("groups", req.params.groupId);
    const bill = await one("expenses", req.params.expenseId, {
      groupId: group._id,
    });
    const amount = bill.splits.find(
      (part: Row) => part.id === group.me,
    )?.amount;
    ensure(amount > 0, "You have no share in this expense");
    const { title, date, notes, receipt } = bill;
    const row = transaction.parse({
      ...selection,
      type: "Expense",
      title,
      date,
      notes,
      receipt,
      amount,
    });
    if (receipt) await one("files", receipt);
    await validate("transactions", row);
    // The existing unique occurrence index also protects concurrent imports.
    return models.transactions.create({
      ...row,
      _id: key,
      occurrence: "split/" + group._id + "/" + bill._id,
    });
  });
  res.status(201).json(result);
});
