import PDFDocument from "pdfkit";
import { expect, it, vi } from "vitest";
import { calculate } from "../modules/split/engine.js";
import { summaryPdf } from "../modules/statements/summary.js";

it("keeps group PDF paid and share totals separate before and after settlement", async () => {
  const members = [
    { _id: "a", name: "A" },
    { _id: "b", name: "B" },
  ];
  const dates = { date: "2026-12-22", createdAt: "2026-12-25" };
  const expenses = [10001, 2000].map((amount) => ({
    ...dates,
    title: "Lunch",
    amount,
    payers: [{ id: "a", amount }],
    splits: [
      { id: "a", amount: amount - 1000 },
      { id: "b", amount: 1000 },
    ],
  }));
  const payment = { ...dates, sender: "b", receiver: "a", amount: 2000 };
  const text = vi.spyOn(PDFDocument.prototype, "text");
  try {
    for (const settlements of [[], [payment]]) {
      text.mockClear();
      await summaryPdf({
        group: { name: "Trip" },
        total: 12001,
        members,
        expenses,
        settlements,
        ...calculate(members, expenses, settlements),
      });
      const lines = text.mock.calls.map(([line]) => line).filter(Boolean);
      expect(lines).not.toContain("Created on");
      expect(lines).not.toContain("25/12/2026");
      expect(lines.filter((line) => line === "22/12/2026")).toHaveLength(
        expenses.length + settlements.length,
      );
      const start = lines.indexOf("Total paid");
      expect(lines.slice(start, start + 6)).toEqual([
        "Total paid",
        "Total share",
        "+120.01",
        "-100.01",
        "0.00",
        "-20.00",
      ]);
    }
  } finally {
    text.mockRestore();
  }
});
