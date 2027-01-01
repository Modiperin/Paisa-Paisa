import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { z } from "zod";
import { toast } from "sonner";
import { api, save, base } from "../services/api";
import { Button } from "./ui/button";
export type R = Record<string, any>;
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
export const money = (n: number) => inr.format(n / 100);
export function minor(v: any) {
  if (
    !z
      .string()
      .regex(/^-?\d+(\.\d{1,2})?$/)
      .safeParse(String(v)).success
  )
    throw Error("Enter an amount with up to two decimals");
  const [a, b = ""] = String(v).replace("-", "").split(".");
  return (String(v).startsWith("-") ? -1 : 1) * Number(a + b.padEnd(2, "0"));
}
export function Details({ values }: { values: Record<string, ReactNode> }) {
  return (
    <dl className="record-details">
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Stats({ values }: { values: R }) {
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      {Object.entries(values).map(([k, v]) => (
        <div className="card metric" key={k}>
          <small>{k}</small>
          <div
            className={
              "text-lg lg:text-xl font-bold break-words " +
              (/expense|liabil|pay/i.test(k) || v < 0
                ? "minus"
                : /income|receive/i.test(k)
                  ? "plus"
                  : "")
            }
          >
            {typeof v === "number" ? money(v) : v}
          </div>
        </div>
      ))}
    </div>
  );
}
export function Fields({
  fields,
  labels,
  v,
  set,
}: {
  fields: R;
  labels?: Record<string, string>;
  v: R;
  set: (v: R) => void;
}) {
  return (
    <>
      {Object.entries(fields).map(([key, type]) => {
        const update = (x: any) =>
            set({
              ...v,
              ...(key === "type" && v.account
                ? { category: "", destination: "" }
                : {}),
              [key]: x,
            }),
          value = v[key] ?? "";
        const label =
          key.replace(/([A-Z])/g, " $1") + (type === "money" ? " (₹)" : "");
        return (
          <label key={key} className="capitalize">
            {labels?.[key] ?? label}
            {Array.isArray(type) ? (
              <select value={value} onChange={(e) => update(e.target.value)}>
                <option value="">Select…</option>
                {type.map((o) => (
                  <option key={o._id ?? o} value={o._id ?? o}>
                    {o.name ?? o}
                  </option>
                ))}
              </select>
            ) : type === "file" ? (
              <>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const fd = new FormData();
                      fd.append("file", file);
                      update((await api("/settings/files", "POST", fd))._id);
                    }
                  }}
                />
                {value && (
                  <a href={base + "/settings/files/" + value} target="_blank">
                    View attachment
                  </a>
                )}
              </>
            ) : type === "check" ? (
              <input
                type="checkbox"
                checked={!!value}
                onChange={(e) => update(e.target.checked)}
              />
            ) : (
              <input
                name={key}
                inputMode={type === "money" ? "decimal" : undefined}
                type={type === "money" ? "number" : type}
                step={type === "money" ? ".01" : undefined}
                value={value}
                onChange={(e) => update(e.target.value)}
              />
            )}
          </label>
        );
      })}
    </>
  );
}
export function Editor({
  path,
  record = {},
  defaults = {},
  fields,
  children,
  onFieldsChange,
  canSave,
  convert,
  after,
  variant = "outline",
  initialFocus,
  ctrlShortcut,
  hideTrigger = false,
  label,
}: {
  path: string;
  record?: R;
  defaults?: R;
  fields: R | ((v: R) => R);
  children?: (v: R, set: (x: R) => void) => ReactNode;
  onFieldsChange?: (previous: R, next: R) => R;
  canSave?: (v: R) => boolean;
  convert?: (x: R) => R;
  after?: (x: R) => void;
  variant?: "outline" | "default";
  initialFocus?: string;
  ctrlShortcut?: string;
  hideTrigger?: boolean;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [visible, show] = useState(false);
  const [v, set] = useState<R>({}),
    [busy, lock] = useState(false);
  const schema = (x: R) => (typeof fields === "function" ? fields(x) : fields);
  function open() {
    const data = { ...defaults, ...record };
    for (const [k, t] of Object.entries(schema(data)))
      if (t === "money" && data[k] != null)
        data[k] = (data[k] / 100).toFixed(2);
    set(data);
    show(true);
  }
  useLayoutEffect(() => {
    if (!visible) return;
    ref.current?.showModal();
    if (initialFocus) {
      const field = ref.current
        ?.querySelector("form")
        ?.elements.namedItem(initialFocus);
      if (field instanceof HTMLElement) field.focus();
    }
  }, [visible, initialFocus]);
  useEffect(() => {
    if (label === "New group") open();
  }, []);
  useEffect(() => {
    if (!ctrlShortcut) return;
    function handleShortcut(event: KeyboardEvent) {
      if (
        !event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        event.isComposing ||
        event.defaultPrevented ||
        event.key.toLowerCase() !== ctrlShortcut
      )
        return;
      event.preventDefault();
      if (!event.repeat && !busy && !document.querySelector("dialog[open]"))
        open();
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [ctrlShortcut, busy, open]);
  const shortcut = ctrlShortcut?.toUpperCase();
  return (
    <>
      {!hideTrigger && (
        <Button
          variant={variant}
          onClick={open}
          aria-keyshortcuts={shortcut && "Control+" + shortcut}
          title={shortcut && "Ctrl+" + shortcut}
        >
          {label}
        </Button>
      )}
      {visible && (
        <dialog
          ref={ref}
          onClose={() => {
            show(false);
            set({});
          }}
          onClick={(e) => {
            if (busy || e.target !== e.currentTarget) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < rect.left ||
              e.clientX > rect.right ||
              e.clientY < rect.top ||
              e.clientY > rect.bottom
            )
              e.currentTarget.close();
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              lock(true);
              try {
                const data = { ...v };
                for (const [k, t] of Object.entries(schema(v)))
                  if (t === "money") data[k] = minor(data[k] || 0);
                const result = await save(
                  path + (record._id ? "/" + record._id : ""),
                  convert ? convert(data) : data,
                  record._id ? "PATCH" : "POST",
                );
                ref.current?.close();
                after?.(result);
              } catch (e) {
                alert((e as Error).message);
              } finally {
                lock(false);
              }
            }}
          >
            <h2>{label}</h2>
            <Fields
              fields={schema(v)}
              v={v}
              set={(next) =>
                set(onFieldsChange ? onFieldsChange(v, next) : next)
              }
            />
            {v.createdAt && (
              <small>
                Created {new Date(v.createdAt).toLocaleString("en-IN")} ·
                Updated {new Date(v.updatedAt).toLocaleString("en-IN")}
              </small>
            )}
            {children?.(v, set)}
            <div className="row">
              <button type="button" onClick={() => ref.current?.close()}>
                Cancel
              </button>
              <Button disabled={busy || (canSave && !canSave(v))}>
                {busy ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
export function Delete({ path }: { path: string }) {
  return (
    <button
      className="minus"
      onClick={() => {
        if (
          confirm(
            "Permanently delete this record and any dependent group data?",
          )
        )
          save(path, {}, "DELETE").catch(() => toast.error("Could not delete"));
      }}
    >
      Delete
    </button>
  );
}
export const active = (rows: R[], current?: string) =>
  rows.filter((x) => !x.archived || x._id === current);
export function Empty() {
  return (
    <p className="card">
      No records yet. Use the actions above to get started.
    </p>
  );
}
