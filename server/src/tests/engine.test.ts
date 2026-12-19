import { it, expect } from "vitest";
import { allocate, calculate } from "../modules/split/engine.js";
for (const [method, weights, result] of [
  ["Equal", [1, 1, 1], [3334, 3333, 3333]],
  ["Exact", [1200, 8800], [1200, 8800]],
  ["Weighted", [2, 3], [4000, 6000]],
  ["Percentage", [2500, 7500], [2500, 7500]],
] as const)
  it(method, () =>
    expect(
      allocate(
        10000,
        method,
        weights.map((value, i) => ({ id: String(i), value })),
      ).map((x) => x.amount),
    ).toEqual(result),
  );
it("matches across multiple payers and selected beneficiaries, including reversal", () => {
  const members = ["a", "b", "c", "d"].map((_id) => ({ _id }));
  const rows = [
    {
      payers: [
        { id: "a", amount: 3000 },
        { id: "b", amount: 1000 },
      ],
      splits: [
        { id: "c", amount: 2000 },
        { id: "d", amount: 2000 },
      ],
    },
  ];
  const before = calculate(members, rows, []);
  expect(before.balances.map((x) => x.net)).toEqual([3000, 1000, -2000, -2000]);
  expect(before.suggestions.length).toBe(3);
  const payments = [{ sender: "c", receiver: "a", amount: 500 }];
  expect(calculate(members, rows, payments).balances[0].net).toBe(2500);
  payments.pop();
  expect(calculate(members, rows, payments)).toEqual(before);
});
