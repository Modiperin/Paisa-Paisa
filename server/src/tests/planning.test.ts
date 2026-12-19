import { it, expect } from "vitest";
import { budgets, due } from "../modules/personal/planning.js";
it("derives repeated utilization from dated expenses", () => {
  const b = budgets(
    "2026-04",
    [{ month: "2026-03", amount: 100, repeat: true }],
    [
      { date: "2026-04-01", type: "Expense", amount: 80 },
      { date: "2026-04-01", type: "Transfer", amount: 80 },
    ],
  );
  expect(b[0].percent).toBe(80);
});
it("keeps a stable schedule key and month anchor", () => {
  const s = { frequency: "Monthly", count: 1, date: "2026-01-31" };
  expect(due(s)).toBe("2026-02-28");
  expect(due({ ...s, count: 2 })).toBe("2026-03-31");
});
