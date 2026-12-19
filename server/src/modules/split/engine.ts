type Part = { id: string; value: number };
export function allocate(amount: number, method: string, parts: Part[]) {
  const weights = parts.map((x) => (method === "Equal" ? 1 : x.value));
  const total = weights.reduce((n, x) => n + x, 0);
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !weights.length ||
    weights.some((x) => !Number.isSafeInteger(x) || x < 0) ||
    !Number.isSafeInteger(total) ||
    !total ||
    (method === "Exact" && total !== amount) ||
    (method === "Percentage" && total !== 10000)
  )
    throw Error(
      "Check shares. Exact amounts must match and percentages must total 100%.",
    );
  const rows = weights.map((w, i) => {
    const product = BigInt(amount) * BigInt(w);
    return {
      i,
      amount: Number(product / BigInt(total)),
      rest: Number(product % BigInt(total)),
    };
  });
  const extra = amount - rows.reduce((n, x) => n + x.amount, 0);
  for (const x of [...rows]
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, extra))
    x.amount++;
  return parts.map((p, i) => ({ ...p, amount: rows[i].amount }));
}
type Entry = Record<string, any>;
export function calculate(
  members: Entry[],
  expenses: Entry[],
  settlements: Entry[],
) {
  const balances = members.map((m) => {
    const id = m._id as string;
    const sum = (key: string) =>
      expenses.reduce(
        (n, x) => n + (x[key].find((p: Part) => p.id === id)?.amount || 0),
        0,
      );
    const payments = (key: string) =>
      settlements.reduce((n, x) => n + (x[key] === id ? x.amount : 0), 0);
    const paid = sum("payers"),
      share = sum("splits"),
      sent = payments("sender"),
      received = payments("receiver"),
      net = paid - share + sent - received;
    if (![paid, share, sent, received, net].every(Number.isSafeInteger))
      throw Error("Balance overflow");
    return { id, name: m.name, paid, share, sent, received, net };
  });
  if (balances.reduce((n, x) => n + BigInt(x.net), 0n) !== 0n)
    throw Error("Unbalanced ledger");
  const pool = balances.map((x) => ({ ...x })),
    suggestions: { sender: string; receiver: string; amount: number }[] = [];
  while (pool.length) {
    pool.sort((a, b) => a.net - b.net || a.id.localeCompare(b.id));
    const debtor = pool[0],
      creditor = pool[pool.length - 1];
    if (!debtor.net) break;
    const amount = Math.min(-debtor.net, creditor.net);
    suggestions.push({ sender: debtor.id, receiver: creditor.id, amount });
    debtor.net += amount;
    creditor.net -= amount;
  }
  return { balances, suggestions };
}
