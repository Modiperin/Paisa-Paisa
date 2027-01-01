import { History } from "./History";
import { filter } from "../../../../server/src/modules/personal/transactions";
import { lazy, Suspense, useId, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { api, base, save } from "../../services/api";
import {
  active,
  Stats,
  Details,
  Editor,
  Delete,
  Fields,
  Empty,
  money,
  minor,
  type R,
} from "../../components/records";
const Charts = lazy(() =>
  import("./Charts").then((x) => ({ default: x.Charts })),
);
const types = ["Expense", "Income", "Transfer"];
const common = { icon: "text", color: "color", archived: "check" };
function subcategories(categories: R[], id: string) {
  const options = categories
    .find((x) => x._id === id)
    ?.subcategories?.split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);
  return options?.length ? options : "text";
}

function ExpenseDetails({
  v,
  set,
  categories,
  accounts,
  titles,
}: {
  v: R;
  set: (next: R) => void;
  categories: R[];
  accounts: R[];
  titles: string[];
}) {
  const title = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [expanded, expand] = useState(false);
  const [cursor, highlight] = useState(-1);
  const query = (v.title ?? "").trim().toLowerCase();
  const matches = useMemo(
    () => titles.filter((t) => t.toLowerCase().includes(query)),
    [titles, query],
  );
  const visible = expanded && matches.length > 0;
  function chooseTitle(value: string) {
    set({ ...v, title: value });
    expand(false);
    highlight(-1);
  }
  const navigating = useRef(false);
  return (
    <>
      <label>
        Category
        <select
          required
          value={v.category ?? ""}
          onPointerDown={() => {
            navigating.current = false;
          }}
          onKeyDown={(e) => {
            navigating.current =
              e.key.startsWith("Arrow") || e.key.length === 1;
            if (e.key === "Tab" && !e.shiftKey && v.account) {
              e.preventDefault();
              title.current?.focus();
            }
          }}
          onChange={(e) => {
            set({ ...v, category: e.target.value, subcategory: "" });
            if (!navigating.current && v.account) title.current?.focus();
          }}
        >
          <option value="" disabled>
            Choose category
          </option>
          {categories
            .filter((c) => c.type === "Expense" && !c.archived)
            .map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Account
        <select
          required
          value={v.account}
          onChange={(e) => set({ ...v, account: e.target.value })}
        >
          {accounts.map((a) => (
            <option key={a._id} value={a._id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <div>
        <label htmlFor={listId + "-input"}>Title</label>
        <input
          id={listId + "-input"}
          ref={title}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={listId}
          aria-activedescendant={
            visible && matches[cursor] ? listId + "-" + cursor : undefined
          }
          required
          maxLength={150}
          value={v.title ?? ""}
          onFocus={() => expand(true)}
          onClick={() => expand(true)}
          onBlur={() => {
            expand(false);
            highlight(-1);
          }}
          onChange={(e) => {
            set({ ...v, title: e.target.value });
            expand(true);
            highlight(-1);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && visible) {
              e.preventDefault();
              expand(false);
              highlight(-1);
            } else if (e.key === "Enter" && visible && matches[cursor]) {
              e.preventDefault();
              chooseTitle(matches[cursor]);
            } else if (
              matches.length &&
              (e.key === "ArrowDown" || e.key === "ArrowUp")
            ) {
              e.preventDefault();
              const next =
                e.key === "ArrowDown"
                  ? (cursor + 1) % matches.length
                  : cursor <= 0
                    ? matches.length - 1
                    : cursor - 1;
              expand(true);
              highlight(next);
              requestAnimationFrame(() =>
                document
                  .getElementById(listId + "-" + next)
                  ?.scrollIntoView({ block: "nearest" }),
              );
            }
          }}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="Previous expense titles"
          hidden={!visible}
          className="mt-1 max-h-36 overflow-y-auto rounded-lg border border-[var(--line)]"
        >
          {visible &&
            matches.map((value, i) => (
              <li
                key={value}
                id={listId + "-" + i}
                role="option"
                aria-selected={cursor === i}
                className={
                  "cursor-pointer px-3 py-2 break-words hover:bg-[var(--soft)] " +
                  (cursor === i ? "active" : "")
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseTitle(value)}
              >
                {value}
              </li>
            ))}
        </ul>
      </div>
      <details className="group">
        <summary className="row py-2 plus">
          Optional details{" "}
          <ChevronDown aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <fieldset className="stack pt-2">
          <Fields
            fields={{
              time: "time",
              subcategory: subcategories(categories, v.category),
              method: "text",
              notes: "text",
              receipt: "file",
            }}
            v={v}
            set={set}
          />
        </fieldset>
      </details>
    </>
  );
}
export function Personal({ page, id }: { page: string; id?: string }) {
  const navigate = useNavigate();
  const initial = useLocation().state?.filters;
  const [month, select] = useState(""),
    [day, pick] = useState(""),
    [filters, set] = useState<R>(initial || { account: id }),
    [index, go] = useState(0);
  const [period, range] = useState(id || initial ? "Custom" : "Monthly");
  const monthly = period === "Monthly";
  const {
    data: d,
    isPending,
    isPlaceholderData,
    isRefetchError,
    refetch,
  } = useQuery({
    queryKey: ["personal", month, monthly],
    refetchInterval: 60000,
    placeholderData: (prev) => (page === "transactions" ? prev : undefined),
    queryFn: () =>
      api(
        "/personal/dashboard?month=" + month + (monthly ? "&view=month" : ""),
      ),
  });
  const expenseTitles = useMemo(() => {
    if (d?.expenseTitles) return d.expenseTitles;
    const unique = new Map<string, string>();
    for (const transaction of d?.transactions ?? []) {
      if (transaction.type !== "Expense") continue;
      const title = transaction.title.trim();
      const key = title.toLowerCase();
      if (title && !unique.has(key)) unique.set(key, title);
    }
    return Array.from(unique.values());
  }, [d?.transactions, d?.expenseTitles]);
  if (isRefetchError)
    return (
      <button onClick={() => refetch()}>Could not refresh ledger. Retry</button>
    );
  if (!d)
    return (
      <p className="animate-pulse">
        {isPending ? "Loading ledger…" : "Could not load ledger"}
      </p>
    );
  const m = month || d.today.slice(0, 7),
    start = dayjs(m + "-01"),
    selected = day || (d.today.startsWith(m) ? d.today : m + "-01");
  const unit = (
    { Daily: "day", Weekly: "week", Monthly: "month", Yearly: "year" } as const
  )[period as "Daily"];
  const fmt = "YYYY-MM-DD",
    from = unit
      ? dayjs(selected).startOf(unit).format(fmt)
      : filters.from || "",
    to = unit ? dayjs(selected).endOf(unit).format(fmt) : filters.to || "";
  const a: R[] = d.accounts,
    c: R[] = d.categories;
  const names = new Map([...a, ...c].map((x) => [x._id, x.name]));
  const find = (id: string) => names.get(id);
  const path = "/personal/" + page;
  const bound = (v: string) => {
    try {
      return v ? minor(v) : 0;
    } catch {
      return 0;
    }
  };
  const criteria = {
    ...filters,
    account: filters.account || "",
    from,
    to,
    min: String(bound(filters.min)),
    max: filters.max ? String(bound(filters.max)) : "",
  };
  const rows = filter(d.transactions, criteria);
  const sum = (type: string, items = rows) =>
    items.reduce((n, t) => n + (t.type === type ? t.amount : 0), 0);
  const income = sum("Income"),
    expense = sum("Expense"),
    assets = a.reduce((n, x) => n + Math.max(0, x.balance), 0),
    liabilities = a.reduce((n, x) => n - Math.min(0, x.balance), 0);
  const txFields = (v: R) => ({
    type: types,
    title: "text",
    amount: "money",
    date: "date",
    time: "time",
    account: active(a, v.account),
    ...(v.type === "Transfer"
      ? { destination: active(a, v.destination) }
      : {
          category: active(c, v.category).filter((x) => x.type === v.type),
          subcategory: subcategories(c, v.category),
        }),
    method: "text",
    notes: "text",
    receipt: "file",
  });
  const accounts = active(a);
  const tx = (label: string, type: string, record?: R) =>
    !record && type === "Expense" ? (
      <Editor
        key={label}
        label={label}
        path="/personal/transactions"
        defaults={{
          date: page === "calendar" ? selected : d.today,
          type,
          account: accounts[0]?._id,
        }}
        fields={{ date: "date", amount: "money" }}
        initialFocus="amount"
        ctrlShortcut="i"
        hideTrigger={
          page === "budgets" ||
          page === "recurring" ||
          page === "categories" ||
          (page === "accounts" && !id)
        }
        canSave={(v) =>
          Boolean(
            v.date &&
            Number(v.amount) > 0 &&
            v.category &&
            v.account &&
            v.title?.trim(),
          )
        }
      >
        {(v, set) =>
          v.type && (
            <ExpenseDetails
              titles={expenseTitles}
              v={v}
              set={set}
              categories={c}
              accounts={accounts}
            />
          )
        }
      </Editor>
    ) : (
      <Editor
        key={label}
        label={label}
        path="/personal/transactions"
        defaults={{ date: page === "calendar" ? selected : d.today, type }}
        fields={txFields}
        record={record}
      />
    );
  const expenseShortcut = accounts.length > 0 && tx("+ Expense", "Expense");
  const nav = (
    <div className="row">
      <h1>{find(id || "") || page}</h1>
      <div className="row">
        <button
          aria-label="Previous month"
          onClick={() => {
            select(start.subtract(1, "month").format("YYYY-MM"));
            pick("");
            go(0);
          }}
        >
          ‹
        </button>
        <input
          aria-label="Month"
          style={{ width: "auto" }}
          type="month"
          value={m}
          onChange={(e) => {
            select(e.target.value);
            pick("");
            go(0);
          }}
        />
        <button
          aria-label="Next month"
          onClick={() => {
            select(start.add(1, "month").format("YYYY-MM"));
            pick("");
            go(0);
          }}
        >
          ›
        </button>
        <button
          onClick={() => {
            select("");
            pick("");
          }}
        >
          Today
        </button>
      </div>
    </div>
  );
  const actions = (
    <div className="row card">
      {accounts.length ? (
        types.map((t) => tx(t === "Transfer" ? t : "+ " + t, t))
      ) : (
        <Link to="/personal/accounts">
          {a.length
            ? "Activate or create an account"
            : "+ Create your first account"}
        </Link>
      )}
      <Link to="/personal/budgets">Budgets</Link>
      <Link to="/personal/calendar">Calendar</Link>
    </div>
  );
  if ((page === "accounts" && !id) || page === "categories") {
    const accounts = page === "accounts",
      items = accounts ? a : c;
    const fields = accounts
      ? {
          name: "text",
          type: [
            "Cash",
            "Bank account",
            "Digital wallet",
            "Credit card",
            "Other",
          ],
          opening: "money",
          date: "date",
          description: "text",
          ...common,
        }
      : {
          name: "text",
          type: types.slice(0, 2),
          subcategories: "text",
          ...common,
        };
    const edit = (record?: R) => (
      <Editor
        label={record ? "Edit" : accounts ? "Add account" : "Add category"}
        path={path}
        record={record}
        defaults={{
          date: d.today,
          color: "#047857",
          type: accounts ? "Cash" : "Expense",
        }}
        fields={fields}
      />
    );
    return (
      <>
        <div className="row">
          <h1>{page}</h1>
          {expenseShortcut}
          {edit()}
        </div>
        {accounts && (
          <Stats
            values={{
              Assets: assets,
              Liabilities: liabilities,
              "Net balance": assets - liabilities,
            }}
          />
        )}
        {!items.length && <Empty />}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((x) => (
            <article className="card" key={x._id}>
              <h2>
                <span style={{ color: x.color }}>{x.icon}</span> {x.name}
              </h2>
              <Details
                values={{
                  Type: x.type,
                  Status: x.archived ? "Archived" : "Active",
                  ...(accounts ? { "Current balance": money(x.balance) } : {}),
                  ...(x.description ? { Description: x.description } : {}),
                  ...(x.subcategories
                    ? { Subcategories: x.subcategories }
                    : {}),
                }}
              />
              {accounts && (
                <Link className="plus" to={path + "/" + x._id}>
                  View transactions →
                </Link>
              )}
              <div className="row">
                {edit(x)}
                <Delete path={path + "/" + x._id} />
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }
  const budget = (record?: R) => (
    <Editor
      label={record ? "Edit" : "Create budget"}
      record={record}
      defaults={{ month: m, warning: 80 }}
      fields={{
        name: "text",
        month: "month",
        category: active(c, record?.category).filter(
          (x) => x.type === "Expense",
        ),
        amount: "money",
        warning: "number",
        repeat: "check",
      }}
      path="/personal/budgets"
    />
  );
  const plans = (
    <div className="card stack">
      <div className="row">
        <h2>Monthly budgets</h2>
        {budget()}
      </div>
      <small>
        Leave category blank for an overall budget. Warning is a percentage.
        Editing a repeated plan changes its original month.
      </small>
      {d.budgets.map((b: R) => (
        <div key={b._id}>
          <div className="row">
            <b>
              {b.name} · {find(b.category) || "Overall"} ({b.month})
            </b>
            <span className={b.percent >= b.warning ? "minus" : ""}>
              {b.percent}%{" "}
              {b.percent >= 100
                ? "Limit reached"
                : b.percent >= b.warning
                  ? "Warning"
                  : ""}
            </span>
          </div>
          <progress
            className="w-full accent-emerald-600"
            value={b.percent}
            max="100"
          />
          <div className="row">
            <Details
              values={{
                Budget: money(b.amount),
                Spent: money(b.spent),
                [b.remaining < 0 ? "Over budget" : "Remaining"]: money(
                  Math.abs(b.remaining),
                ),
              }}
            />
            {page === "budgets" && (
              <>
                {budget(b)}
                <Delete path={path + "/" + b._id} />
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
  if (page === "budgets")
    return (
      <>
        {nav}
        {expenseShortcut}
        <button onClick={() => save(path + "/copy", { month: m })}>
          Copy previous month
        </button>
        {plans}
      </>
    );
  if (page === "recurring") {
    const editor = (record?: R) => (
      <Editor
        label={record ? "Edit" : "Add schedule"}
        record={record}
        path={path}
        defaults={{ type: "Expense", date: d.today, frequency: "Monthly" }}
        fields={(v: R) => ({
          ...txFields(v),
          type: types.slice(0, 2),
          frequency: ["Daily", "Weekly", "28 days", "Monthly", "Yearly"],
          end: "date",
          confirm: "check",
          paused: "check",
        })}
      />
    );
    return (
      <>
        <h1>Recurring</h1>
        {expenseShortcut}
        <small>
          Check Confirm to require approval before posting each occurrence.
        </small>
        {editor()}
        {d.recurring.map((x: R) => (
          <div className="card row" key={x._id}>
            <div className="grow">
              <h2>{x.title}</h2>
              <Details
                values={{
                  [x.type]: money(x.amount),
                  Frequency: x.frequency,
                  "Next date": x.paused ? "Paused" : x.next,
                }}
              />
            </div>
            {x.confirm &&
              !x.paused &&
              x.next <= d.today &&
              (!x.end || x.next <= x.end) && (
                <button
                  onClick={() => save(path + "/" + x._id + "/confirm", {})}
                >
                  Confirm occurrence
                </button>
              )}
            {editor(x)}
            <Delete path={path + "/" + x._id} />
          </div>
        ))}
      </>
    );
  }
  const query = new URLSearchParams(criteria);
  if (page === "transactions")
    return (
      <>
        {isPlaceholderData && <p role="status">Updating transactions…</p>}
        <History
          {...{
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
          }}
          month={m}
          today={d.today}
          accounts={a}
          categories={c}
          canAdd={!!accounts.length}
        />
      </>
    );
  const calendar = page === "calendar",
    dash = page === "dashboard";
  const visible = calendar ? rows.filter((t) => t.date === selected) : rows;
  const slice = visible.slice(index * 15, index * 15 + (dash ? 5 : 15));
  const change = (v: R) => {
    set(v);
    go(0);
  };
  return (
    <>
      {nav}
      {actions}
      {!calendar && !dash && (
        <div className="card grid gap-3 grid-cols-2 lg:grid-cols-4">
          <label>
            Period
            <select
              value={period}
              onChange={(e) => {
                range(e.target.value);
                go(0);
              }}
            >
              {["Daily", "Weekly", "Monthly", "Yearly", "Custom"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {["Daily", "Weekly"].includes(period) && (
            <label>
              Reference date
              <input
                type="date"
                value={selected}
                onChange={(e) => pick(e.target.value)}
              />
            </label>
          )}
          <Fields
            fields={{
              ...(period === "Custom" ? { from: "date", to: "date" } : {}),
              search: "search",
              account: a,
              category: c,
              type: types,
              min: "money",
              max: "money",
              sort: ["Date", "Amount"],
            }}
            v={filters}
            set={change}
          />
        </div>
      )}
      <Stats
        values={{
          "Current balance": assets - liabilities,
          Income: income,
          Expenses: expense,
          "Net income": income - expense,
        }}
      />
      {(dash || page === "statistics") && (
        <>
          <Suspense
            fallback={
              <div
                role="status"
                aria-label="Loading charts"
                className="card h-64 animate-pulse"
              />
            }
          >
            <Charts
              rows={rows}
              find={find}
              days={dayjs(to).diff(dayjs(from), "day") + 1}
              select={(category: string) =>
                category
                  ? navigate("/personal/transactions", {
                      state: { filters: { ...filters, category, from, to } },
                    })
                  : change({ ...filters, category })
              }
            />
          </Suspense>
          {plans}
        </>
      )}
      {!calendar && !dash && (
        <div className="row">
          {["csv", "xlsx"].map((x) => (
            <a
              key={x}
              href={base + "/personal/export?" + query + "&format=" + x}
            >
              Download {x.toUpperCase()}
            </a>
          ))}
        </div>
      )}
      {calendar && (
        <article className="card">
          <div className="grid grid-cols-7 text-center">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((x) => (
              <small key={x}>{x}</small>
            ))}
            {Array.from({ length: start.daysInMonth() }, (_, i) => {
              const date = start.date(i + 1).format(fmt),
                x = d.calendar[date];
              return (
                <button
                  key={date}
                  style={{
                    gridColumnStart: i ? undefined : start.day() + 1,
                    padding: 2,
                    fontSize: "clamp(9px,1vw,14px)",
                    overflowWrap: "anywhere",
                  }}
                  className={
                    "block! min-h-20 border border-slate-200 " +
                    (selected === date ? "active " : "") +
                    (date === d.today ? "ring-2 ring-emerald-500" : "")
                  }
                  onClick={() => {
                    pick(date);
                    go(0);
                  }}
                >
                  {i + 1}
                  {x && (
                    <>
                      <p className="plus">+{money(x.income)}</p>
                      <p className="minus">−{money(x.expense)}</p>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </article>
      )}
      <article className="card">
        <h2>
          {calendar ? selected : dash ? "Recent transactions" : "Transactions"}
        </h2>
        {!slice.length && <Empty />}
        {Array.from(new Set(slice.map((t) => t.date))).map((date) => {
          const group = rows.filter((t) => t.date === date);
          return (
            <div key={date}>
              <small>
                {date} · Income {money(sum("Income", group))} · Expenses{" "}
                {money(sum("Expense", group))}
              </small>
              {slice
                .filter((t) => t.date === date)
                .map((t) => (
                  <div
                    className="row py-3 border-b border-slate-200"
                    key={t._id}
                  >
                    <div>
                      <b>{t.title}</b>
                      <p>
                        Account · {find(t.account)}{" "}
                        {t.destination
                          ? "→ " + find(t.destination)
                          : " · Category · " + find(t.category)}{" "}
                        {t.time}
                      </p>
                      <small>
                        {t.notes} {t.method} {t.subcategory}
                      </small>
                    </div>
                    <b className={t.type === "Expense" ? "minus" : "plus"}>
                      {t.type} {money(t.amount)}
                    </b>
                    <div className="row">
                      {tx("Edit", t.type, t)}
                      {tx("Duplicate", t.type, { ...t, _id: undefined })}
                      <Delete path={"/personal/transactions/" + t._id} />
                    </div>
                  </div>
                ))}
            </div>
          );
        })}
        {!dash && (
          <div className="row">
            <button disabled={!index} onClick={() => go(index - 1)}>
              Previous
            </button>
            {index + 1}
            <button
              disabled={(index + 1) * 15 >= visible.length}
              onClick={() => go(index + 1)}
            >
              Next
            </button>
          </div>
        )}
      </article>
    </>
  );
}
