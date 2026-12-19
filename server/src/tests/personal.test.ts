import { it, expect } from "vitest";
import { balance, summary, filter } from "../modules/personal/service.js";
it("transfers and repayments only move balances", () => {
  const a = { _id: "bank", opening: 500 },
    b = { _id: "card", opening: 100, type: "Credit card" };
  const t = [
    { account: "bank", destination: "card", type: "Transfer", amount: 100 },
  ];
  expect([balance(a, t), balance(b, t), summary(t).net]).toEqual([400, 0, 0]);
});
it("uses transaction date after editing and deletion", () => {
  const t = { type: "Expense", amount: 150, date: "2026-05-03" };
  const spend = () => summary(filter([t], { from: "2026-05-02" })).expense;
  expect(spend()).toBe(150);
  t.date = "2026-04-01";
  expect(spend()).toBe(0);
  expect(summary([]).expense).toBe(0);
});
it("orders the full filtered history by date, amount, title or type", () => {
  const common = { date: "2026-12-10", type: "Expense", account: "bank" };
  const rows = [
    { ...common, title: "Tea", time: "09:30", amount: 500 },
    { ...common, title: "Bus", time: "18:30", amount: 1500 },
    {
      ...common,
      title: "Gift",
      date: "2026-12-09",
      type: "Income",
      amount: 900,
    },
  ];
  const titles = (sort = "") => filter(rows, { sort }).map((t) => t.title);
  expect(titles()).toEqual(["Bus", "Tea", "Gift"]);
  expect(titles("Oldest")).toEqual(["Gift", "Tea", "Bus"]);
  expect(titles("Lowest")).toEqual(["Tea", "Gift", "Bus"]);
  expect(titles("Amount")).toEqual(["Bus", "Gift", "Tea"]);
  expect(titles("Title")).toEqual(["Bus", "Gift", "Tea"]);
  expect(titles("ReverseTitle")).toEqual(["Tea", "Gift", "Bus"]);
  expect(titles("Type")).toEqual(["Bus", "Tea", "Gift"]);
  expect(filter(rows, { type: "Expense", max: "900", search: "TE" })).toEqual([
    rows[0],
  ]);
});
