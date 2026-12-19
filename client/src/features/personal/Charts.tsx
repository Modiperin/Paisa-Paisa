import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  PieChart,
  Pie,
  LineChart,
  Line,
} from "recharts";
import { money, type R } from "../../components/records";
export function Charts({
  rows,
  find,
  days,
  select,
}: {
  rows: R[];
  find: (s: string) => string;
  days: number;
  select: (s: string) => void;
}) {
  const group = (field: string, type: string) => {
    const map = new Map<string, number>();
    for (const x of rows)
      if (x.type === type)
        map.set(x[field], (map.get(x[field]) || 0) + x.amount);
    return [...map]
      .sort((a, b) => b[1] - a[1])
      .map(([id, value], i) => ({
        id,
        name: find(id),
        value,
        fill: ["#059669", "#f39a64", "#6483d4", "#bb84df", "#35b7ac"][i % 5],
      }));
  };
  const expenses = group("category", "Expense"),
    series: R = {};
  const length = new Set(rows.map((x) => x.date.slice(0, 7))).size > 1 ? 7 : 10;
  for (const t of rows) {
    const date = t.date.slice(0, length);
    const bucket = (series[date] ??= { date, Expense: 0, Income: 0 });
    if (t.type !== "Transfer") bucket[t.type] += t.amount;
  }
  const data = Object.values(series).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const tip = <Tooltip formatter={(v) => money(Number(v))} />;
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <article className="card">
        <h2>Spending by category</h2>
        {expenses.length ? (
          <ResponsiveContainer width="100%" height={190}>
            <PieChart>
              <Pie
                data={expenses}
                dataKey="value"
                innerRadius={55}
                outerRadius={85}
                onClick={(_, i) => select(expenses[i].id)}
              />
              {tip}
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <small>No expenses in this period</small>
        )}
        {expenses.map((x) => (
          <button
            key={x.id}
            className="row w-full"
            onClick={() => select(x.id)}
          >
            {x.name} <span>{money(x.value)}</span>
          </button>
        ))}
        <button onClick={() => select("")}>All categories</button>
      </article>
      <article className="card">
        <h2>Income & expenses</h2>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data}>
            <XAxis dataKey="date" fontSize={10} />
            <Bar dataKey="Income" fill="#059669" />
            <Bar dataKey="Expense" fill="#dc5966" />
            {tip}
          </BarChart>
        </ResponsiveContainer>
        <h2>Spending trend</h2>
        <ResponsiveContainer width="100%" height={90}>
          <LineChart data={data}>
            <Line dataKey="Expense" stroke="#dc5966" />
            {tip}
          </LineChart>
        </ResponsiveContainer>
        Daily average ·{" "}
        {money(
          Math.round(
            expenses.reduce((n, x) => n + x.value, 0) / (days > 0 ? days : 1),
          ),
        )}
      </article>
      {["Income", "Expense"].map((t) => (
        <article key={t} className="card">
          <h2>
            {t === "Income" ? "Income by category" : "Expenses by account"}
          </h2>
          {group(t === "Income" ? "category" : "account", t).map((x) => (
            <div className="row" key={x.id}>
              {x.name}
              <b>{money(x.value)}</b>
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
