import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, base, cache } from "../../services/api";
import { Details, Fields, money, type R } from "../../components/records";
export function Reports({
  entry,
  path,
  full,
  memberSummary,
}: {
  entry: R;
  path: string;
  full: boolean;
  memberSummary?: (id: string) => React.ReactNode;
}) {
  const [queue, set] = useState<R[]>([]),
    [failure, setFailure] = useState(""),
    [ids, choose] = useState<string[]>([]),
    [recipients, selectRecipients] = useState<string[]>([]),
    [busy, lock] = useState(false);
  const previewStart = useRef<HTMLHeadingElement>(null);
  const eligible = entry.members.filter(
    (m: R) => m.email && !m.archived && m._id !== entry.group.me,
  );
  useEffect(() => {
    if (queue.length) previewStart.current?.scrollIntoView({ block: "center" });
  }, [queue.length]);
  const history = useQuery({
    queryKey: ["logs", path],
    enabled: full,
    queryFn: () => api(path + "/email-history"),
  });
  const links = (url: string) => (
    <div className="row">
      <a href={base + url + "/reports/pdf"}>PDF ↓</a>
      <a href={base + url + "/reports/excel"}>Excel ↓</a>
    </div>
  );
  async function preview(
    members: string[],
    request: boolean,
    groupPdf = false,
  ) {
    lock(true);
    setFailure("");
    set([]);
    try {
      set(
        await Promise.all(
          members.map(async (id) => {
            const url = path + "/members/" + id + "/email/";
            return {
              ...(await api(url + "preview", "POST", { request, groupPdf })),
              url,
              memberId: id,
              request,
              pdf: true,
              excel: false,
              message: "",
            };
          }),
        ),
      );
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : "Could not load the preview.",
      );
    } finally {
      lock(false);
    }
  }
  async function send() {
    if (
      !confirm(
        queue[0]?.groupPdf
          ? "Share the full group ledger and all payment suggestions in separate emails to " +
              queue.map((x) => x.email).join(", ") +
              "?"
          : "Send " + queue.length + " individual email(s) now?",
      )
    )
      return;
    lock(true);
    try {
      for (const x of queue) {
        const { subject, message, request, pdf, excel, token, digest } = x;
        await api(x.url + "send", "POST", {
          groupPdf: x.groupPdf,
          subject,
          message,
          request,
          pdf,
          excel,
          token,
          digest,
          confirm: true,
        });
        set((q) => q.filter((item) => item !== x));
        if (x.groupPdf)
          selectRecipients((current) =>
            current.filter((id) => id !== x.memberId),
          );
        toast.success("Sent to " + x.email);
      }
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : "Delivery could not be confirmed.",
      );
      set([]);
    } finally {
      lock(false);
      await cache.invalidateQueries({ queryKey: ["logs", path] });
    }
  }
  return (
    <article className="card stack">
      <h2>{full ? "Download reports & email" : "Payment requests"}</h2>
      {failure && (
        <p role="alert" className="minus">
          {failure} Open a new preview to retry.
        </p>
      )}
      {full && (
        <>
          <div className="stack rounded-xl p-4 bg-[var(--bg)]">
            <h2>Full group report</h2>
            <p>
              One PDF with all {entry.expenses.length} expenses, notes,
              contributions, shares, recorded payments and suggested payments
              for all {entry.members.length} members.
            </p>
            <div className="row">
              <a className="action active" href={base + path + "/reports/pdf"}>
                Download group PDF ↓
              </a>
              <a href={base + path + "/reports/excel"}>Group Excel ↓</a>
            </div>
            <fieldset disabled={busy || !!queue[0]?.groupPdf} className="stack">
              <legend className="font-semibold mb-2">Email group PDF</legend>
              <small>
                Choose one or more members. Each receives a separate email with
                the same full report. Add missing email addresses under Members.
              </small>
              {eligible.length > 0 && (
                <button
                  onClick={() =>
                    selectRecipients(eligible.map((m: R) => m._id))
                  }
                >
                  Select all active members except me
                </button>
              )}
              {entry.members.map((m: R) => (
                <label
                  key={m._id}
                  className="flex items-center gap-2 break-all"
                >
                  <input
                    type="checkbox"
                    disabled={!m.email}
                    checked={recipients.includes(m._id)}
                    onChange={(e) =>
                      selectRecipients(
                        e.target.checked
                          ? [...recipients, m._id]
                          : recipients.filter((id) => id !== m._id),
                      )
                    }
                  />
                  {m.name}
                  {m.archived ? " (archived)" : ""} · {m.email || "No email"}
                </label>
              ))}
              <button
                className="active"
                disabled={!recipients.length}
                onClick={() => preview(recipients, false, true)}
              >
                Preview group PDF emails ({recipients.length})
              </button>
            </fieldset>
          </div>
          <h2>Individual statements</h2>
        </>
      )}
      {entry.members.map((m: R) => {
        const due = entry.suggestions.find(
          (s: R) => s.sender === m._id && s.receiver === entry.group.me,
        );
        return (
          <div key={m._id} className="row">
            {memberSummary ? (
              <strong className="w-40">{m.name}</strong>
            ) : (
              m.name
            )}
            {memberSummary && (
              <div className="grow">{memberSummary(m._id)}</div>
            )}
            {full && links(path + "/members/" + m._id)}
            {m.email && (
              <button disabled={busy} onClick={() => preview([m._id], false)}>
                Email statement
              </button>
            )}
            {due && m.email && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={ids.includes(m._id)}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...ids, m._id]
                          : ids.filter((x) => x !== m._id),
                      )
                    }
                  />
                  Select
                </label>
                <button disabled={busy} onClick={() => preview([m._id], true)}>
                  Send payment request · {money(due.amount)}
                </button>
              </>
            )}
          </div>
        );
      })}
      {!!ids.length && (
        <button disabled={busy} onClick={() => preview(ids, true)}>
          Preview selected requests
        </button>
      )}
      {queue.length > 0 && <h2 ref={previewStart}>Email preview</h2>}
      {queue.map((x) => (
        <div key={x.token} className="card stack">
          <b>To {x.email}</b>
          {x.groupPdf && (
            <a className="plus" href={base + path + "/reports/pdf"}>
              Attachment · Full group PDF ↓
            </a>
          )}
          <p className="whitespace-pre-line">
            {x.text.replace("Thank you,", x.message + "\nThank you,")}
          </p>
          {x.payment && (
            <img width={180} src={x.payment.image} alt="UPI payment code" />
          )}
          <Fields
            fields={{
              subject: "text",
              message: "text",
              ...(x.groupPdf
                ? {}
                : { ...(x.request ? {} : { pdf: "check" }), excel: "check" }),
            }}
            v={x}
            set={(v) => set(queue.map((y) => (y === x ? v : y)))}
          />
        </div>
      ))}
      {!!queue.length && (
        <div className="row">
          <button disabled={busy} onClick={() => set([])}>
            Cancel
          </button>
          <button disabled={busy} onClick={send}>
            Confirm and send
          </button>
        </div>
      )}
      {full && (
        <>
          <h2>Email history</h2>
          {history.data?.map((x: R) => (
            <div key={x._id} className="border-t pt-3">
              <b>{x.subject}</b>
              <Details
                values={{
                  Recipient: x.email,
                  Status: x.status,
                  [x.sentAt ? "Sent" : "Created"]: new Date(
                    x.sentAt || x.createdAt,
                  ).toLocaleString("en-IN"),
                  ...(x.groupPdf ? { Attachment: "Full group PDF" } : {}),
                }}
              />
              {x.reason}
              {x.status === "Failed" && (
                <button
                  onClick={() =>
                    preview([x.participant], x.amount > 0, x.groupPdf)
                  }
                >
                  Retry preview
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </article>
  );
}
