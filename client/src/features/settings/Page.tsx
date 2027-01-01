import { Link } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Fields, minor, type R } from "../../components/records";
import { api, base, save } from "../../services/api";
export function SettingsPage({ page = "payment" }: { page?: string }) {
  const path = "/settings/payment-profile";
  const { data } = useQuery({
    queryKey: ["profile"],
    enabled: page === "payment",
    queryFn: () => api(path),
  });
  const [profile, set] = useState<R>(),
    [amount, change] = useState("1"),
    [image, show] = useState(""),
    [backup, load] = useState<any>(),
    [mode, select] = useState("merge");
  return (
    <>
      <h1>Settings</h1>
      <div className="row">
        {["payment", "email", "backup"].map((x) => (
          <Link
            className={"action capitalize " + (page === x ? "active" : "")}
            key={x}
            to={"/settings/" + x}
          >
            {x}
          </Link>
        ))}
      </div>
      {page === "payment" && data && (
        <article className="card stack">
          <h2>Payment profile</h2>
          <small>
            Emails and individual PDFs use your uploaded image when someone owes
            you money. Without an image they use a generated QR for the exact
            amount. Mode controls the preview below.
          </small>
          <Fields
            fields={{
              name: "text",
              upi: "text",
              mode: ["Generated", "Static"],
              image: "file",
              instructions: "text",
              note: "text",
            }}
            v={profile || { mode: "Generated", ...data }}
            set={set}
          />
          <button
            disabled={!profile}
            onClick={() => save(path, profile, "PATCH")}
          >
            Save profile
          </button>
          <h2>Payment QR preview</h2>
          <label>
            Preview amount (₹)
            <input
              type="number"
              value={amount}
              onChange={(e) => {
                change(e.target.value);
                show("");
              }}
            />
          </label>
          <button
            onClick={async () =>
              show(
                (await api(path + "/qr", "POST", { amount: minor(amount) }))
                  .image,
              )
            }
          >
            Preview saved QR
          </button>
          {image && (
            <>
              <img src={image} width={240} alt="UPI QR" />₹{amount} · Static
              images may omit the amount.
            </>
          )}
        </article>
      )}
      {page === "email" && (
        <article className="card">
          <h2>Email delivery</h2>
          SMTP credentials are managed on the server.
          <button
            onClick={async () => {
              try {
                await api("/settings/email/test", "POST");
                toast.success("SMTP verified");
              } catch (error) {
                // The API client already displays server errors.
                if (error instanceof TypeError)
                  toast.error("Cannot reach the backend.");
              }
            }}
          >
            Verify SMTP connection
          </button>
        </article>
      )}
      {page === "backup" && (
        <article className="card stack">
          <h2>Private JSON backups</h2>
          {["personal", "split", "all"].map((x) => (
            <a key={x} href={base + "/settings/backup?scope=" + x}>
              Download {x} ↓
            </a>
          ))}
          <label>
            Restore file
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                load(undefined);
                try {
                  const content = JSON.parse(await e.target.files![0].text());
                  load({
                    content,
                    preview: await api("/settings/backup", "POST", { content }),
                  });
                } catch {
                  toast.error("Invalid backup");
                }
              }}
            />
          </label>
          {backup && (
            <>
              <pre className="overflow-auto">
                {JSON.stringify(backup.preview, null, 2)}
              </pre>
              <select
                aria-label="Restore mode"
                value={mode}
                onChange={(e) => select(e.target.value)}
              >
                <option value="merge">Merge missing IDs</option>
                <option value="replace">Replace selected collections</option>
              </select>
              <button
                onClick={async () => {
                  if (confirm("Confirm " + mode + " of the listed data?")) {
                    await save("/settings/backup", {
                      content: backup.content,
                      mode,
                      confirm: true,
                    });
                    load(undefined);
                  }
                }}
              >
                Restore
              </button>
            </>
          )}
        </article>
      )}
    </>
  );
}
