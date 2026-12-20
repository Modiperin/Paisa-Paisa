import type { ReactNode } from "react";
import { ChevronDown, ReceiptText, Paperclip } from "lucide-react";
import dayjs from "dayjs";
import { base } from "../../services/api";
import { money, type R } from "../../components/records";
import "./expenses.css";

export function ExpenseCard({
  expense,
  me,
  name,
  children,
}: {
  expense: R;
  me: string;
  name: (key: string) => string;
  children: ReactNode;
}) {
  const {
    title,
    amount,
    date,
    category,
    notes,
    receipt,
    payers,
    splits,
    method,
  } = expense;
  const paid = new Map<string, number>(payers.map((p: R) => [p.id, p.amount]));
  const shares = new Map<string, number>(
    splits.map((p: R) => [p.id, p.amount]),
  );
  const people = [...new Set([...paid.keys(), ...shares.keys()])];
  const display = (id: string) => (id === me ? "You" : name(id));
  const mine = (paid.get(me) ?? 0) - (shares.get(me) ?? 0);
  return (
    <article className="card shared-bill">
      <div className="row">
        <div className="flex items-center gap-3 min-w-0">
          <span className="bill-icon">
            <ReceiptText />
          </span>
          <div className="min-w-0">
            <h2>{title}</h2>
            <small>
              {dayjs(date).format("D MMM YYYY")}
              {category ? " · " + category : ""}
            </small>
          </div>
        </div>
        <div>
          <small>Expense total</small>
          <strong>{money(amount)}</strong>
        </div>
      </div>
      <details className="bill-breakdown">
        <summary className="bill-summary">
          <span>
            <small>Paid by</small>
            <b>{[...paid.keys()].map(display).join(", ")}</b>
          </span>
          <span>
            <small>Split between</small>
            <b>
              {shares.size} {shares.size === 1 ? "person" : "people"} · {method}
            </b>
          </span>
          <ChevronDown aria-hidden="true" />
        </summary>
        <table aria-label={title + " contributions and shares"}>
          <thead>
            <tr>
              <th>Member</th>
              <th>Paid</th>
              <th>Share</th>
            </tr>
          </thead>
          <tbody>
            {people.map((id) => (
              <tr key={id}>
                <th scope="row">
                  {display(id)}
                  {id === me && name(id) !== "Me" && (
                    <small> ({name(id)})</small>
                  )}
                </th>
                <td className={paid.has(id) ? "plus" : ""}>
                  {paid.has(id) ? money(paid.get(id)!) : "—"}
                </td>
                <td>
                  {shares.has(id) ? (
                    money(shares.get(id)!)
                  ) : (
                    <small>Excluded</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {people.includes(me) && (
        <b className={mine > 0 ? "plus" : mine < 0 ? "minus" : ""}>
          {mine === 0
            ? "Your share is covered"
            : money(Math.abs(mine)) +
              (mine > 0
                ? " paid on behalf of others"
                : " of your share covered by others")}
        </b>
      )}
      {notes && <p>{notes}</p>}
      {receipt && (
        <a
          className="flex gap-2 plus"
          href={base + "/settings/files/" + receipt}
          target="_blank"
          rel="noreferrer"
        >
          <Paperclip />
          View receipt
        </a>
      )}
      <div className="bill-actions">{children}</div>
    </article>
  );
}
