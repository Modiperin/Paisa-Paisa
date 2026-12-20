import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownUp,
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  Ellipsis,
  ChartColumn,
  Coins,
  BookOpen,
} from "lucide-react";
import dayjs from "dayjs";
import { Delete, Fields, money, type R } from "../../components/records";
import { base } from "../../services/api";
import { orders } from "../../../../server/src/modules/personal/transactions";
import "./history.css";

const icons: Record<string, string> = {
  "Food & Drinks": "🍜",
  Groceries: "🛒",
  Transportation: "🚕",
  Fuel: "⛽",
  Rent: "🏠",
  Shopping: "🛍️",
  Education: "📚",
  Healthcare: "💊",
  Entertainment: "🎬",
  Travel: "✈️",
  Salary: "💼",
  Utilities: "💡",
};
function group(rows: R[], key: (t: R) => string) {
  const groups = new Map<string, R[]>();
  for (const t of rows) {
    const k = key(t);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  }
  return [...groups];
}
function totals(items: R[]) {
  let income = 0,
    expense = 0;
  for (const t of items) {
    if (t.type === "Income") income += t.amount;
    if (t.type === "Expense") expense += t.amount;
  }
  return (
    <>
      <span className="Income">
        <small>Income</small>
        {money(income)}
      </span>
      <span className="Expense">
        <small>Expenses</small>
        {money(expense)}
      </span>
    </>
  );
}
interface Props {
  rows: R[];
  filters: R;
  accounts: R[];
  categories: R[];
  types: string[];
  set: (v: R) => void;
  range: (v: string) => void;
  pick: (v: string) => void;
  select: (v: string) => void;
  period: string;
  selected: string;
  month: string;
  today: string;
  tx: (label: string, type: string, record?: R) => ReactNode;
  query: URLSearchParams;
  income: number;
  expense: number;
  canAdd: boolean;
}
export function History({
  rows,
  filters,
  set,
  period,
  range,
  selected,
  pick,
  select,
  tx,
  query,
  income,
  expense,
  types,
  month,
  today,
  accounts,
  categories,
  canAdd,
}: Props) {
  const [panel, show] = useState(""),
    [tab, view] = useState("Daily"),
    [expanded, expand] = useState("");
  const names = new Map([...accounts, ...categories].map((x) => [x._id, x]));
  const order = filters.sort || "Date";
  const grouped = order === "Date" || order === "Oldest";
  const filtered =
    period !== "Monthly" ||
    ["account", "category", "type", "min", "max"].some((k) => filters[k]);
  function changeMonth(m: string) {
    if (!m) return;
    select(m);
    pick("");
    range("Monthly");
  }
  function chooseDay(date: string) {
    pick(date);
    range("Daily");
    view("Daily");
    show("");
  }
  function switchTab(next: string) {
    view(next);
    show("");
    if (next === "Daily" && period === "Daily") range("Monthly");
    if (next === "Monthly") range("Yearly");
    else if (next === "Calendar" || tab === "Monthly") range("Monthly");
  }
  const ref = dayjs(selected);
  const unit =
    (
      {
        Daily: "day",
        Weekly: "week",
        Yearly: "year",
        Monthly: "month",
        Custom: "month",
      } as const
    )[period as "Daily" | "Weekly" | "Yearly" | "Monthly" | "Custom"] ||
    "month";
  function move(step: number) {
    const next = ref.add(step, unit);
    select(next.format("YYYY-MM"));
    pick(next.format("YYYY-MM-DD"));
  }
  const toggle = (name: string) => show(panel === name ? "" : name);
  const control = (name: string, icon: ReactNode, on = false) => (
    <button
      aria-label={name}
      title={name}
      aria-expanded={panel === name}
      className={on || panel === name ? "lit" : ""}
      onClick={() => toggle(name)}
    >
      {icon}
    </button>
  );
  function row(t: R) {
    const cat = names.get(t.category),
      open = expanded === t._id;
    const icon =
      cat?.icon && !["↗", "↘"].includes(cat.icon)
        ? cat.icon
        : icons[cat?.name] || cat?.icon || "⇄";
    const account = names.get(t.account)?.name;
    const destination = names.get(t.destination)?.name;
    return (
      <div key={t._id}>
        <button
          className="entry"
          aria-expanded={open}
          onClick={() => expand(open ? "" : t._id)}
        >
          <span title={cat?.name}>
            {icon} {cat?.name || t.type}
          </span>
          <span>
            {t.title}
            <small>
              {!grouped && dayjs(t.date).format("DD MMM YY · ")}
              {account}
              {destination && " → " + destination}
            </small>
            {tab === "Description" && (
              <small>
                {t.notes || t.subcategory || t.method || "No notes"}
              </small>
            )}
          </span>
          <span className={t.type}>
            <span className="sr-only">{t.type} </span>
            {money(t.amount)}
          </span>
        </button>
        {open && (
          <div className="entry-info">
            <p>
              {[t.date, t.time, t.type, cat?.name, t.subcategory, t.method]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>
              {account}
              {destination && " → " + destination}
            </p>
            {tab !== "Description" && <p>{t.notes}</p>}
            {t.receipt && (
              <a
                href={base + "/settings/files/" + t.receipt}
                target="_blank"
                rel="noreferrer"
              >
                View receipt
              </a>
            )}
            <div className="row">
              {tx("Edit", t.type, t)}
              {tx("Duplicate", t.type, { ...t, _id: undefined })}
              <Delete path={"/personal/transactions/" + t._id} />
            </div>
          </div>
        )}
      </div>
    );
  }
  const dates = group(rows, (t) => t.date);
  const start = dayjs(month + "-01");
  return (
    <div className="history">
      <div className="ledger-head">
        <div className="ledger-tools">
          {control("Search", <Search />, !!filters.search)}
          <h1>Transactions</h1>
          <div>
            {control("Sort", <ArrowDownUp />, order !== "Date")}
            {control("Filters", <Filter />, !!filtered)}
            {control("More actions", <Ellipsis />)}
          </div>
        </div>
        {panel && (
          <div className="ledger-panel">
            {panel === "Search" && (
              <input
                type="search"
                autoFocus
                aria-label="Search transactions"
                placeholder="Search titles and notes"
                value={filters.search || ""}
                onChange={(e) => set({ ...filters, search: e.target.value })}
              />
            )}
            {panel === "Sort" && (
              <label>
                Sort by
                <select
                  value={order}
                  onChange={(e) => {
                    set({ ...filters, sort: e.target.value });
                    view("Daily");
                    show("");
                  }}
                >
                  {Object.entries(orders).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {panel === "Filters" && (
              <>
                <label>
                  Period
                  <select
                    value={period}
                    onChange={(e) => {
                      range(e.target.value);
                      view("Daily");
                    }}
                  >
                    {["Daily", "Weekly", "Monthly", "Yearly", "Custom"].map(
                      (p) => (
                        <option key={p}>{p}</option>
                      ),
                    )}
                  </select>
                </label>
                {["Weekly", "Daily"].includes(period) && (
                  <label>
                    Reference date
                    <input
                      type="date"
                      value={selected}
                      onChange={(e) => {
                        if (e.target.value) {
                          pick(e.target.value);
                          select(e.target.value.slice(0, 7));
                        }
                      }}
                    />
                  </label>
                )}
                <Fields
                  fields={{
                    ...(period === "Custom"
                      ? { from: "date", to: "date" }
                      : {}),
                    type: types,
                    category: categories,
                    account: accounts,
                    min: "money",
                    max: "money",
                  }}
                  v={filters}
                  set={set}
                />
                <button
                  onClick={() => {
                    set({});
                    changeMonth(today.slice(0, 7));
                    view("Daily");
                  }}
                >
                  Reset all
                </button>
                <button onClick={() => show("")}>
                  Show {rows.length} results
                </button>
              </>
            )}
            {panel === "More actions" && (
              <>
                {canAdd && (
                  <>
                    {tx("+ Income", "Income")}
                    {tx("Transfer", "Transfer")}
                  </>
                )}
                <button
                  onClick={() => {
                    changeMonth(today.slice(0, 7));
                    view("Daily");
                    show("");
                  }}
                >
                  This month
                </button>
                <Link to="/personal/budgets">Budgets</Link>
                {["csv", "xlsx"].map((x) => (
                  <a
                    key={x}
                    href={base + "/personal/export?" + query + "&format=" + x}
                  >
                    Download {x.toUpperCase()}
                  </a>
                ))}
                <small>
                  Current balance{" "}
                  {money(accounts.reduce((n, a) => n + a.balance, 0))}
                </small>
              </>
            )}
            {panel === "More" && (
              <>
                {[
                  "Dashboard",
                  "Categories",
                  "Budgets",
                  "Recurring",
                  "Calendar",
                ].map((x) => (
                  <Link key={x} to={"/personal/" + x.toLowerCase()}>
                    {x}
                  </Link>
                ))}
                <Link to="/split/dashboard">Split Bills</Link>
                <Link to="/settings">Settings</Link>
              </>
            )}
          </div>
        )}
        <div className="ledger-month">
          {period === "Custom" ? (
            <button onClick={() => toggle("Filters")}>
              {filters.from || "Start"} – {filters.to || "End"}
            </button>
          ) : (
            <>
              <button aria-label={"Previous " + unit} onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <label>
                {unit === "year"
                  ? ref.format("YYYY")
                  : unit === "month"
                    ? start.format("MMM YYYY")
                    : unit === "day"
                      ? ref.format("D MMM YYYY")
                      : query.get("from") + " – " + query.get("to")}
                <input
                  aria-label="Month"
                  type="month"
                  value={month}
                  onChange={(e) => {
                    changeMonth(e.target.value);
                    view("Daily");
                  }}
                />
              </label>
              <button aria-label={"Next " + unit} onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </>
          )}
        </div>
        <div className="ledger-tabs">
          {["Daily", "Calendar", "Monthly", "Summary", "Description"].map(
            (x) => (
              <button
                key={x}
                aria-pressed={x === tab}
                onClick={() => switchTab(x)}
              >
                {x}
              </button>
            ),
          )}
        </div>
        <div className="ledger-totals">
          <div>
            Income<p className="Income">{money(income)}</p>
          </div>
          <div>
            Expenses<p className="Expense">{money(expense)}</p>
          </div>
          <div>
            Net<p>{money(income - expense)}</p>
          </div>
        </div>
      </div>
      {!canAdd && (
        <Link className="block p-4" to="/personal/accounts">
          Create or activate an account
        </Link>
      )}
      {tab === "Calendar" ? (
        <div className="ledger-grid">
          {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((x) => (
            <small key={x}>{x}</small>
          ))}
          {Array.from({ length: start.daysInMonth() }, (_, i) => {
            const date = start.date(i + 1).format("YYYY-MM-DD"),
              count = dates.find(([d]) => d === date)?.[1].length;
            return (
              <button
                key={date}
                style={{ gridColumnStart: i ? undefined : start.day() + 1 }}
                onClick={() => chooseDay(date)}
              >
                {i + 1}
                <small>{count && count + " tx"}</small>
              </button>
            );
          })}
        </div>
      ) : !rows.length ? (
        <p className="p-8 text-center">No matching transactions</p>
      ) : tab === "Monthly" ? (
        group(rows, (t) => t.date.slice(0, 7))
          .sort(([a], [b]) => b.localeCompare(a))
          .map(([m, items]) => (
            <button
              className="day-line"
              key={m}
              onClick={() => {
                changeMonth(m);
                view("Daily");
              }}
            >
              <b>{dayjs(m + "-01").format("MMMM")}</b>
              {totals(items)}
            </button>
          ))
      ) : tab === "Summary" ? (
        group(rows, (t) => t.category || "Transfer").map(([id, items]) => (
          <button
            className="day-line"
            key={id}
            onClick={() => {
              set({
                ...filters,
                category: items[0].category,
                type: items[0].type,
              });
              view("Daily");
            }}
          >
            <b>
              {names.get(id)?.name || "Transfers"} ({items.length})
            </b>
            {id === "Transfer"
              ? money(items.reduce((n, t) => n + t.amount, 0))
              : totals(items)}
          </button>
        ))
      ) : !grouped ? (
        rows.map(row)
      ) : (
        dates.map(([date, items]) => {
          const day = dayjs(date);
          return (
            <div key={date} className="day-block">
              <div className="day-line">
                <div>
                  <b>{day.format("DD")}</b>{" "}
                  <em data-day={day.day()}>{day.format("ddd")}</em>{" "}
                  {period !== "Monthly" && (
                    <small>{day.format("MMM YY")}</small>
                  )}
                </div>
                {totals(items)}
              </div>
              {items.map(row)}
            </div>
          );
        })
      )}
      <div className="ledger-add">{canAdd && tx("+ Expense", "Expense")}</div>
      <div className="ledger-bottom">
        <button
          className="lit"
          onClick={() => {
            changeMonth(today.slice(0, 7));
            view("Daily");
            show("");
            window.scrollTo(0, 0);
          }}
        >
          <BookOpen />
          {dayjs(today).format("DD/MM")}
        </button>
        <Link to="/personal/statistics">
          <ChartColumn />
          Stats
        </Link>
        <Link to="/personal/accounts">
          <Coins />
          Accounts
        </Link>
        <button aria-expanded={panel === "More"} onClick={() => toggle("More")}>
          <Ellipsis />
          More
        </button>
      </div>
    </div>
  );
}
