import { AddToMoneyManager, useImportOptions } from "./AddToMoneyManager";
import { ExpenseCard } from "./ExpenseCard";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, base, save } from "../../services/api";
import {
  Editor,
  Delete,
  Fields,
  Stats,
  Empty,
  money,
  active,
  type R,
} from "../../components/records";
import { Reports } from "./Reports";
import { ExpenseEditor } from "./ExpenseEditor";
const root = "/split/groups";
export function Split({ id, tab = "overview" }: { id?: string; tab?: string }) {
  const nav = useNavigate();
  const importOptions = useImportOptions(id, tab === "expenses");
  const { data, isPending } = useQuery({
    queryKey: ["split"],
    queryFn: () => api("/split/dashboard"),
  });
  const [f, set] = useState<R>({});
  if (!data)
    return (
      <p className="animate-pulse">
        {isPending ? "Loading groups…" : "Unable to load groups"}
      </p>
    );
  const groups: R[] = data.groups,
    live = groups.filter((x) => !x.group.archived),
    date = data.today;
  const entry = groups.find((x) => x.group._id === id);
  const groupEdit = (record?: R) => (
    <Editor
      path={root}
      label={
        record ? "Edit group" : id === "new" ? "New group" : "Create group"
      }
      record={record}
      defaults={{ date, type: "Trip" }}
      fields={{
        name: "text",
        description: "text",
        type: ["Trip", "Friends", "Roommates", "Family", "Event", "Other"],
        icon: "text",
        date: "date",
        end: "date",
        ...(record ? { me: active(entry!.members), archived: "check" } : {}),
      }}
      after={(x) => nav(root + "/" + x._id)}
    />
  );
  const mine = (d: R) => d.balances.find((x: R) => x.id === d.group.me).net;
  if (!id || id === "new") {
    const receive = live.reduce((n, x) => n + Math.max(0, mine(x)), 0),
      pay = live.reduce((n, x) => n - Math.min(0, mine(x)), 0);
    return (
      <>
        <div className="row">
          <h1>Shared expenses</h1>
          {groupEdit()}
        </div>
        <Stats
          values={{
            "To receive": receive,
            "To pay": pay,
            Net: receive - pay,
            "Active groups": String(live.length),
          }}
        />
        <h2>Recently updated</h2>
        {!groups.length && <Empty />}
        {groups.map((x) => (
          <article className="card row" key={x.group._id}>
            <Link to={root + "/" + x.group._id}>
              {x.group.icon} {x.group.name} {x.group.archived && "· Archived"}
              <p>
                {x.members.length} members · {money(x.total)} spent
              </p>
            </Link>
            <Link to={root + "/" + x.group._id + "/settlements"}>
              {money(mine(x))} ·{" "}
              {x.suggestions.length
                ? x.suggestions.length + " pending"
                : "Settled"}
            </Link>
          </article>
        ))}
        <h2>Recent expenses</h2>
        {live
          .flatMap((x) =>
            x.expenses.map((e: R) => ({ ...e, group: x.group.name })),
          )
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 6)
          .map((x) => (
            <Link
              className="card row"
              to={root + "/" + x.groupId + "/expenses"}
              key={x._id}
            >
              {x.date} · {x.group} / {x.title}
              <b>{money(x.amount)}</b>
            </Link>
          ))}
      </>
    );
  }
  if (!entry) return <Link to={root}>Return to groups</Link>;
  const {
    group: g,
    members,
    expenses,
    settlements,
    suggestions,
    balances,
  } = entry;
  const path = root + "/" + id;
  const name = (key: string) => members.find((m: R) => m._id === key)?.name;
  const member = (record?: R) => (
    <Editor
      path={path + "/members"}
      record={record}
      label={record ? "Edit" : "Add member"}
      fields={{
        name: "text",
        email: "email",
        phone: "tel",
        upi: "text",
        color: "color",
        archived: "check",
      }}
    />
  );
  const settlement = (record?: R, values?: R) => (
    <Editor
      path={path + "/settlements"}
      label={record ? "Edit" : values ? "Record payment" : "Add settlement"}
      record={record}
      defaults={{ date, method: "UPI", ...values }}
      fields={{
        date: "date",
        sender: members,
        receiver: members,
        amount: "money",
        method: ["Cash", "UPI", "Bank transfer", "Other"],
        reference: "text",
        notes: "text",
        receipt: "file",
      }}
    />
  );
  const expense = (record?: R) => (
    <ExpenseEditor
      path={path}
      record={record}
      members={members}
      date={date}
      me={g.me}
    />
  );
  const overview = tab === "overview";
  return (
    <>
      <h1>
        {g.icon} {g.name}
      </h1>
      <div className="row">
        {[
          "overview",
          "expenses",
          "members",
          "balances",
          "settlements",
          "reports",
          "settings",
        ].map((t) => (
          <Link
            className={"action capitalize " + (tab === t ? "active" : "")}
            key={t}
            to={path + (t === "overview" ? "" : "/" + t)}
          >
            {t === "settlements" ? "Settle up" : t}
          </Link>
        ))}
      </div>
      {overview && (
        <>
          <p>{g.description}</p>
          <Stats
            values={{
              Spent: entry.total,
              "My balance": mine(entry),
              Members: String(members.length),
              Status: suggestions.length ? "Pending" : "Settled",
            }}
          />
          <div className="row">
            {expense()}
            {member()}
            {settlement()}
          </div>
          <div className="card row">
            <div>
              <h2>Full group report</h2>
              <small>Every expense, member balance and suggested payment</small>
            </div>
            <a className="action active" href={base + path + "/reports/pdf"}>
              Download group PDF ↓
            </a>
            <Link className="action" to={path + "/reports"}>
              Email group PDF →
            </Link>
          </div>
        </>
      )}
      {["reports", "balances", "settlements"].includes(tab) && (
        <Reports entry={entry} path={path} full={tab === "reports"} />
      )}
      {tab === "settings" && (
        <article className="card row">
          {groupEdit(g)}
          <button
            onClick={async () =>
              nav(root + "/" + (await save(path + "/duplicate", {}))._id)
            }
          >
            Duplicate structure
          </button>
          <Delete path={path} />
        </article>
      )}
      {tab === "members" && (
        <>
          {member()}
          {members.map((m: R) => (
            <article className="card row" key={m._id}>
              {m.name} {g.me === m._id ? "(me)" : ""}{" "}
              {m.archived ? "Archived" : ""} {m.email}
              {member(m)}
              <Delete path={path + "/members/" + m._id} />
            </article>
          ))}
        </>
      )}
      {tab === "expenses" && (
        <>
          {expense()}
          <div className="grid sm:grid-cols-3 gap-3">
            <Fields
              fields={{ search: "search", member: members, category: "text" }}
              v={f}
              set={set}
            />
          </div>
          {expenses
            .filter(
              (x: R) =>
                x.title
                  .toLowerCase()
                  .includes((f.search || "").toLowerCase()) &&
                (!f.category || x.category === f.category) &&
                (!f.member ||
                  [...x.payers, ...x.splits].some((p) => p.id === f.member)),
            )
            .map((x: R) => (
              <ExpenseCard key={x._id} expense={x} me={g.me} name={name}>
                {expense(x)}
                {expense({ ...x, _id: undefined })}
                <AddToMoneyManager
                  expense={x}
                  me={g.me}
                  options={importOptions}
                />
                <Delete path={path + "/expenses/" + x._id} />
              </ExpenseCard>
            ))}
        </>
      )}
      {(overview || tab === "balances") &&
        balances.map((b: R) => (
          <article className="card" key={b.id}>
            <h2>
              {b.name} · {b.net > 0 ? "Receive" : b.net < 0 ? "Pay" : "Settled"}{" "}
              {money(Math.abs(b.net))}
            </h2>
            <p>
              Paid {money(b.paid)} · Share {money(b.share)} · Sent{" "}
              {money(b.sent)} · Received {money(b.received)}
            </p>
          </article>
        ))}
      {(overview || tab === "balances" || tab === "settlements") && (
        <>
          <h2>{suggestions.length ? "Suggested payments" : "Fully settled"}</h2>
          {suggestions.map((s: R) => (
            <div className="card row" key={s.sender + s.receiver}>
              {name(s.sender)} pays {name(s.receiver)} {money(s.amount)}
              {settlement(undefined, s)}
            </div>
          ))}
        </>
      )}
      {tab === "settlements" && (
        <>
          {settlement()}
          <h2>Recorded payments</h2>
          {settlements.map((s: R) => (
            <div className="card row" key={s._id}>
              {s.date} · {name(s.sender)} → {name(s.receiver)} {money(s.amount)}{" "}
              · {s.method} {s.reference}
              {settlement(s)}
              <Delete path={path + "/settlements/" + s._id} />
            </div>
          ))}
        </>
      )}
    </>
  );
}
