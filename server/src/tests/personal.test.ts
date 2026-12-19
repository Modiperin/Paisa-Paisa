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
