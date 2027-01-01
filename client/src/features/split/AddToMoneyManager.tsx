import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { Check } from "lucide-react";
import { Editor, Fields, money, type R } from "../../components/records";
import { api } from "../../services/api";

export function useImportOptions(
  groupId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["split-imports", groupId],
    enabled: enabled && !!groupId,
    queryFn: async () => {
      const data = await api("/personal/split-imports/" + groupId);
      return {
        categories: data.categories as R[],
        accounts: data.accounts as R[],
        imported: new Set<string>(data.imported),
      };
    },
  });
}

export function AddToMoneyManager({
  record,
  amount,
  payee,
  options,
}: {
  record: R;
  amount?: number;
  payee?: string;
  options: ReturnType<typeof useImportOptions>;
}) {
  const { data } = options;
  const settlement = payee !== undefined;
  const source = (settlement ? "settlements/" : "") + record._id;
  const accounts = settlement
    ? data?.accounts.filter((a) => a.type === "Bank account")
    : data?.accounts;
  if (data?.imported.has(source))
    return (
      <span className="plus flex items-center gap-1">
        <Check /> Added to Money Manager
      </span>
    );
  if (!amount)
    return <small className="self-center">No personal share to add</small>;
  return (
    <Editor
      label="Add to Money Manager"
      path={"/personal/split-imports/" + record.groupId + "/" + source}
      defaults={{
        category: "",
        account: "",
        ...(settlement && { date: record.date }),
      }}
      fields={{}}
      canSave={(v) =>
        Boolean(data && v.category && v.account && (!settlement || v.date))
      }
    >
      {(v, set) =>
        v.category !== undefined && (
          <>
            <div>
              <div className="row">
                <b>{settlement ? "Settlement to " + payee : record.title}</b>
                <b>{money(amount)}</b>
              </div>
              <small>
                {settlement ? "Paid" : "Your share"} ·{" "}
                {dayjs(record.date).format("D MMM YYYY")}
              </small>
              {data &&
                [...data.imported].some(
                  (id) => id.startsWith("settlements/") !== settlement,
                ) && (
                  <p role="note">
                    You’ve already imported{" "}
                    {settlement ? "expense shares" : "settlements"} from this
                    group. Check that you’re not counting the same spending
                    twice.
                  </p>
                )}
            </div>
            {!data ? (
              options.isError ? (
                <button type="button" onClick={() => options.refetch()}>
                  Retry loading accounts and categories
                </button>
              ) : (
                <p>Loading…</p>
              )
            ) : !accounts?.length ? (
              <Link to="/personal/accounts">
                {settlement
                  ? "Create or activate a bank account"
                  : "Create or activate an account"}
              </Link>
            ) : !data.categories.length ? (
              <Link to="/personal/categories">
                Create or activate an expense category
              </Link>
            ) : (
              <Fields
                labels={settlement ? { account: "Bank account" } : undefined}
                fields={{
                  category: data.categories,
                  account: accounts,
                  ...(settlement && { date: "date" }),
                }}
                v={v}
                set={set}
              />
            )}
          </>
        )
      }
    </Editor>
  );
}
