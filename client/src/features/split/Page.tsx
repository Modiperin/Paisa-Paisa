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
  Details,
  Empty,
  money,
  active,
  type R,
} from "../../components/records";
import { Reports } from "./Reports";
import { ExpenseEditor } from "./ExpenseEditor";
const root = "/split/groups";
type Contact = { name: string; email: string };
function Expenditure({ balance: b }: { balance: R }) {
  return (
    <>
      <span>{money(b.share)}</span>
      <small className="block mt-1 font-normal">
        {money(b.paid)} upfront
        {b.sent > 0 && ` + ${money(b.sent)} settled`}
        {b.received > 0 && ` − ${money(b.received)} received`}
        {b.net < 0 && ` + ${money(-b.net)} to pay`}
        {b.net > 0 && ` − ${money(b.net)} to receive`}
      </small>
    </>
  );
}

function MemberSuggestions({
  draft,
  members,
  select,
}: {
  draft: R;
  members: R[];
  select: (person: Contact) => void;
}) {
  const query = (draft.name || "").trim().toLowerCase();
  const { data, isLoading, isError } = useQuery<Contact[]>({
    queryKey: ["split-contacts"],
    queryFn: () => api("/split/contacts"),
    enabled: !!query,
    staleTime: 300000,
  });
  if (!query) return null;
  if (isLoading) return <small role="status">Looking up members…</small>;
  if (isError)
    return <small>Suggestions unavailable. Enter details manually.</small>;
  if (data?.length === 0)
    return (
      <small>
        No private contact list configured. You can still enter details
        manually.
      </small>
    );
  const matches = data?.filter(
    (person) =>
      (person.name.toLowerCase().includes(query) ||
        person.email.toLowerCase().includes(query)) &&
      !(draft.name === person.name && draft.suggestedEmail === person.email) &&
      !members.some((m) =>
        person.email
          ? m.email?.toLowerCase() === person.email.toLowerCase()
          : m.name.toLowerCase() === person.name.toLowerCase(),
      ),
  );
  if (!matches?.length) return null;
  return (
    <div
      className="member-suggestions"
      role="group"
      aria-label="Suggested members"
    >
      {matches.map((person) => (
        <button
          key={person.email || person.name}
          type="button"
          onClick={() => select(person)}
        >
          <b>{person.name}</b>
          <small>{person.email || "Email missing · enter manually"}</small>
        </button>
      ))}
    </div>
  );
}
export function Split({ id, tab = "overview" }: { id?: string; tab?: string }) {
  const nav = useNavigate();
  const importOptions = useImportOptions(
    id,
    tab === "expenses" || tab === "settlements",
  );
  const groupId = id && id !== "new" ? id : undefined;
  const { data, isPending, isRefetchError, refetch } = useQuery({
    queryKey: ["split", groupId ?? "summary"],
    queryFn: () =>
      api(
        "/split/dashboard?" +
          (groupId ? "groupId=" + encodeURIComponent(groupId) : "view=summary"),
      ),
  });
  const [f, set] = useState<R>({});
  if (isRefetchError)
    return (
      <button onClick={() => refetch()}>
        Could not refresh balances. Retry
      </button>
    );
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
  if (!id || id === "new") {
    const receive = live.reduce((n, x) => n + Math.max(0, x.net), 0),
      pay = live.reduce((n, x) => n - Math.min(0, x.net), 0);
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
            "Net outstanding": receive - pay,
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
                {x.memberCount} members · {money(x.total)} spent
              </p>
            </Link>
            <Link to={root + "/" + x.group._id + "/settlements"}>
              <Details
                values={{
                  [x.net < 0 ? "You owe" : "You receive"]: x.net
                    ? money(Math.abs(x.net))
                    : "Settled",
                  "Pending payments": x.pending,
                }}
              />
            </Link>
          </article>
        ))}
        <h2>Recent expenses</h2>
        {data.recent.map((x: R) => (
          <Link
            className="card row"
            to={root + "/" + x.groupId + "/expenses"}
            key={x._id}
          >
            <div>
              <b>{x.title}</b>
              <p>
                <small>
                  {x.group} · {x.date}
                </small>
              </p>
            </div>
            <Details values={{ "Expense total": money(x.amount) }} />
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
      fields={{ name: "text" }}
      initialFocus="name"
      onFieldsChange={(previous, next) => {
        if (
          !record &&
          previous.suggestedEmail &&
          previous.email === previous.suggestedEmail
        )
          return { ...next, email: "", suggestedEmail: undefined };
        return next;
      }}
      convert={(data) => {
        delete data.suggestedEmail;
        return data;
      }}
    >
      {(draft, set) => (
        <>
          {!record && (
            <MemberSuggestions
              draft={draft}
              members={members}
              select={(person) =>
                set({ ...draft, ...person, suggestedEmail: person.email })
              }
            />
          )}
          <Fields
            fields={{
              email: "email",
              phone: "tel",
              upi: "text",
              color: "color",
              archived: "check",
            }}
            v={draft}
            set={set}
          />
        </>
      )}
    </Editor>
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
  const byMember = new Map<string, R>(balances.map((b: R) => [b.id, b]));
  const self = byMember.get(g.me)!;
  const remaining = (b: R) => (
    <span className={b.net > 0 ? "plus" : b.net < 0 ? "minus" : ""}>
      {b.net
        ? (b.net > 0 ? "To receive " : "To pay ") + money(Math.abs(b.net))
        : "Settled"}
    </span>
  );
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
          {g.description && <p>{g.description}</p>}
          <Stats
            values={{
              "Total group cost": entry.total,
              "Total expenditure": <Expenditure balance={self} />,
              "You paid upfront": self.paid,
              [self.net > 0
                ? "To receive"
                : self.net < 0
                  ? "To pay"
                  : "Your balance"]: self.net ? Math.abs(self.net) : "Settled",
            }}
          />
          <div className="row">
            {expense()}
            {member()}
            {settlement()}
          </div>
          <article className="card spending">
            <div className="row">
              <h2>Spending by member</h2>
              <small>
                {members.length} {members.length === 1 ? "member" : "members"} ·{" "}
                {expenses.length}{" "}
                {expenses.length === 1 ? "expense" : "expenses"}
              </small>
            </div>
            <p>
              Each person’s share is their part of the total cost. Paid upfront
              is what they covered for the group.
            </p>
            <table aria-label="Spending by member">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Share of cost</th>
                  <th>Paid upfront</th>
                  <th>Still due</th>
                </tr>
              </thead>
              <tbody>
                {[self, ...balances.filter((b: R) => b.id !== g.me)].map(
                  (b: R) => (
                    <tr key={b.id}>
                      <th scope="row">
                        {b.id === g.me
                          ? b.name === "Me"
                            ? "You"
                            : b.name + " (you)"
                          : b.name}
                        <small>{remaining(b)}</small>
                      </th>
                      <td>{money(b.share)}</td>
                      <td>{money(b.paid)}</td>
                      <td>{remaining(b)}</td>
                    </tr>
                  ),
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Group total</th>
                  <td>{money(entry.total)}</td>
                  <td>{money(entry.total)}</td>
                  <td>{suggestions.length ? "Pending" : "Settled"}</td>
                </tr>
              </tfoot>
            </table>
            <div className="row">
              <small>Settlements only change what’s still due.</small>
              <Link className="plus" to={path + "/balances"}>
                View payments sent and received →
              </Link>
            </div>
          </article>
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
        <Reports
          entry={entry}
          path={path}
          full={tab === "reports"}
          memberSummary={
            tab === "balances"
              ? (id) => (
                  <div className="metric member-expenditure font-semibold">
                    <small>Total expenditure</small>
                    <Expenditure balance={byMember.get(id)!} />
                  </div>
                )
              : undefined
          }
        />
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
              <div className="grow">
                <h2>
                  {m.name} {g.me === m._id ? "(you)" : ""}
                </h2>
                <Details
                  values={{
                    Email: m.email || "Not provided",
                    Status: m.archived ? "Archived" : "Active",
                  }}
                />
              </div>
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
                  record={x}
                  amount={x.splits.find((s: R) => s.id === g.me)?.amount}
                  options={importOptions}
                />
                <Delete path={path + "/expenses/" + x._id} />
              </ExpenseCard>
            ))}
        </>
      )}
      {tab === "balances" &&
        balances.map((b: R) => (
          <article className="card" key={b.id}>
            <h2>
              {b.name} · {b.net > 0 ? "Receive" : b.net < 0 ? "Pay" : "Settled"}{" "}
              {money(Math.abs(b.net))}
            </h2>
            <Details
              values={{
                "Expenses paid": money(b.paid),
                "Total expenditure": money(b.share),
                "Payments sent": money(b.sent),
                "Payments received": money(b.received),
              }}
            />
          </article>
        ))}
      {(overview || tab === "balances" || tab === "settlements") && (
        <>
          <h2>{suggestions.length ? "Suggested payments" : "Fully settled"}</h2>
          {suggestions.map((s: R) => (
            <div className="card row" key={s.sender + s.receiver}>
              <b>
                {name(s.sender)} pays {name(s.receiver)}
              </b>
              <Details values={{ "Amount due": money(s.amount) }} />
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
              <div className="grow">
                <h2>
                  {name(s.sender)} paid {name(s.receiver)}
                </h2>
                <Details
                  values={{
                    Amount: money(s.amount),
                    Date: s.date,
                    Method: s.method,
                    ...(s.reference ? { Reference: s.reference } : {}),
                  }}
                />
              </div>
              {s.sender === g.me && (
                <AddToMoneyManager
                  record={s}
                  amount={s.amount}
                  payee={name(s.receiver)}
                  options={importOptions}
                />
              )}
              {settlement(s)}
              <Delete path={path + "/settlements/" + s._id} />
            </div>
          ))}
        </>
      )}
    </>
  );
}
