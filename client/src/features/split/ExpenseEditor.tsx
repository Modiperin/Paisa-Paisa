import { Editor, Fields, minor, money, type R } from "../../components/records";
import { allocate } from "../../../../server/src/modules/split/engine";

const decimal = (n: number) => (n / 100).toFixed(2);
function read(x: unknown) {
  if (x == null || x === "") return 0;
  try {
    return minor(x);
  } catch {
    return NaN;
  }
}
function distribute(v: R) {
  const ids = Object.keys(v.share);
  const amount = v.method === "Percentage" ? 10000 : read(v.amount);
  if (!ids.length) return v;
  const equal =
    Number.isSafeInteger(amount) && amount > 0
      ? allocate(
          amount,
          "Equal",
          ids.map((id) => ({ id, value: 1 })),
        )
      : [];
  const share = Object.fromEntries(
    ids.map((id, i) => [
      id,
      v.method === "Weighted"
        ? "1"
        : equal.length
          ? decimal(equal[i].amount)
          : "",
    ]),
  );
  return { ...v, share };
}
function changeShare(v: R, id: string, value: string) {
  const share = { ...v.share, [id]: value };
  if (v.method !== "Exact") return { ...v, share };
  const total = Object.values(share).reduce<number>(
    (sum, x) => sum + read(x),
    0,
  );
  return {
    ...v,
    share,
    amount: Number.isSafeInteger(total) ? decimal(total) : v.amount,
  };
}
function breakdown(v: R) {
  const amount = read(v.amount);
  const payers = v.multiple
    ? Object.entries(v.paid)
        .map(([id, x]) => ({ id, amount: read(x) }))
        .filter((p) => p.amount !== 0)
    : [{ id: v.payer, amount }];
  const remaining = amount - payers.reduce((sum, p) => sum + p.amount, 0);
  let error = "";
  let splits: ReturnType<typeof allocate> = [];
  if (!Number.isSafeInteger(amount) || amount <= 0)
    error = "Enter a positive amount with up to two decimals.";
  else if (!Object.keys(v.share).length)
    error = "Select at least one person to share the expense.";
  else {
    try {
      splits = allocate(
        amount,
        v.method,
        Object.entries(v.share).map(([id, x]) => ({
          id,
          value: v.method === "Equal" ? 1 : read(x),
        })),
      );
    } catch {
      error =
        v.method === "Percentage"
          ? "Percentages must total 100%."
          : "Check the individual shares and enter up to two decimals.";
    }
  }
  if (
    !error &&
    (!payers.length ||
      payers.some(
        (p) => !p.id || !Number.isSafeInteger(p.amount) || p.amount <= 0,
      ) ||
      remaining !== 0)
  )
    error = v.multiple
      ? "Contributions must match the expense total."
      : "Choose a payer.";
  return { amount, payers, splits, remaining, error };
}
export function ExpenseEditor({
  path,
  record,
  members,
  date,
  me,
}: {
  path: string;
  record?: R;
  members: R[];
  date: string;
  me: string;
}) {
  const people = members.filter(
    (m) =>
      !m.archived ||
      [...(record?.splits || []), ...(record?.payers || [])].some(
        (x) => x.id === m._id,
      ),
  );
  const multiple = record?.payers.length > 1;
  const defaults = {
    date,
    method: "Exact",
    payer: record?.payers[0].id || me,
    multiple,
    paid: Object.fromEntries(
      multiple ? record!.payers.map((p: R) => [p.id, decimal(p.amount)]) : [],
    ),
    share: Object.fromEntries(
      record
        ? record.splits.map((p: R) => [p.id, decimal(p.value)])
        : people.map((m) => [m._id, ""]),
    ),
  };
  return (
    <Editor
      path={path + "/expenses"}
      label={record ? (record._id ? "Edit" : "Duplicate") : "Add expense"}
      record={record}
      defaults={defaults}
      fields={{ title: "text", amount: "money", date: "date" }}
      onFieldsChange={(prev, next) =>
        prev.amount !== next.amount && next.method === "Exact"
          ? distribute(next)
          : next
      }
      canSave={(v) => !!v.share && !breakdown(v).error}
      convert={(v) => {
        const { payers, splits, error } = breakdown({
          ...v,
          amount: decimal(v.amount),
        });
        if (error) throw Error(error);
        return { ...v, payers, splits };
      }}
    >
      {(v, set) => {
        if (!v.share) return null;
        const { amount, remaining, error, splits } = breakdown(v);
        return (
          <>
            <fieldset className="stack">
              <legend className="font-semibold mb-2">
                Who shares this expense?
              </legend>
              <Fields
                fields={{
                  method: ["Exact", "Equal", "Percentage", "Weighted"],
                }}
                v={v}
                set={(next) => next.method && set(distribute(next))}
              />
              {v.method === "Exact" && (
                <small>
                  Changing the total or selecting people splits it equally.
                  Editing a share updates the total.
                </small>
              )}
              <div className="row">
                <b>Member</b>
                <b>
                  {v.method === "Percentage"
                    ? "Percentage (%)"
                    : v.method === "Weighted"
                      ? "Weight"
                      : "Share (₹)"}
                </b>
              </div>
              {people.map((m) => {
                const id = m._id,
                  checked = Object.hasOwn(v.share, id);
                return (
                  <div key={id} className="grid grid-cols-2 gap-2 items-center">
                    <label>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const share = { ...v.share };
                          if (checked) delete share[id];
                          else share[id] = "";
                          const next = { ...v, share };
                          set(
                            v.method === "Exact" || v.method === "Percentage"
                              ? distribute(next)
                              : {
                                  ...next,
                                  share: checked
                                    ? share
                                    : { ...share, [id]: "1" },
                                },
                          );
                        }}
                      />
                      {m.name}
                    </label>
                    {checked && (
                      <div className="text-right">
                        {v.method !== "Equal" && (
                          <input
                            type="number"
                            min="0"
                            step=".01"
                            inputMode="decimal"
                            placeholder="0.00"
                            aria-label={m.name + " share"}
                            value={v.share[id]}
                            onChange={(e) =>
                              set(changeShare(v, id, e.target.value))
                            }
                          />
                        )}
                        {v.method !== "Exact" && splits.length > 0 && (
                          <small>
                            {money(splits.find((s) => s.id === id)!.amount)}
                          </small>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="row">
                {v.method === "Exact" && (
                  <button
                    type="button"
                    className="plus"
                    onClick={() => set(distribute(v))}
                  >
                    Split equally
                  </button>
                )}
                <b aria-live="polite">
                  Total {money(Number.isFinite(amount) ? amount : 0)}
                </b>
              </div>
            </fieldset>
            <fieldset className="stack">
              <legend className="font-semibold mb-2">Who paid?</legend>
              <label>
                <input
                  type="checkbox"
                  checked={v.multiple}
                  onChange={(e) => set({ ...v, multiple: e.target.checked })}
                />
                Multiple payers
              </label>
              {!v.multiple ? (
                <Fields fields={{ payer: people }} v={v} set={set} />
              ) : (
                <>
                  <small>
                    Enter each contribution. Leave non-payers blank. Anyone can
                    pay, even if they have no share.
                  </small>
                  {people.map((m) => {
                    const id = m._id;
                    const pay = (x: string) =>
                      set({ ...v, paid: { ...v.paid, [id]: x } });
                    return (
                      <div
                        className="grid grid-cols-2 gap-2 items-center"
                        key={id}
                      >
                        <span>{m.name}</span>
                        <input
                          type="number"
                          step=".01"
                          min="0"
                          inputMode="decimal"
                          placeholder="Paid ₹"
                          aria-label={m.name + " paid"}
                          value={v.paid[id] ?? ""}
                          onChange={(e) => pay(e.target.value)}
                        />
                        {remaining > 0 && !read(v.paid[id]) && (
                          <button
                            type="button"
                            className="plus col-span-2 justify-self-end"
                            onClick={() => pay(decimal(remaining))}
                          >
                            Assign {money(remaining)} to {m.name}
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {Number.isFinite(remaining) && (
                    <div
                      aria-live="polite"
                      className={remaining ? "minus" : "plus"}
                    >
                      {money(amount - remaining)} paid ·{" "}
                      {remaining === 0
                        ? "Fully covered"
                        : money(Math.abs(remaining)) +
                          (remaining > 0 ? " remaining" : " over total")}
                    </div>
                  )}
                </>
              )}
            </fieldset>
            {error && (
              <small className="minus" role="status">
                {error}
              </small>
            )}
            <Fields
              fields={{ category: "text", notes: "text", receipt: "file" }}
              v={v}
              set={set}
            />
          </>
        );
      }}
    </Editor>
  );
}
