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
  expense,
  me,
  options,
}: {
  expense: R;
  me: string;
  options: ReturnType<typeof useImportOptions>;
}) {
  const amount = expense.splits.find((s: R) => s.id === me)?.amount;
  const { data } = options;
  if (data?.imported.has(expense._id))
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
      path={"/personal/split-imports/" + expense.groupId + "/" + expense._id}
      defaults={{ category: "", account: "" }}
      fields={{}}
      canSave={(v) => Boolean(data && v.category && v.account)}
    >
      {(v, set) =>
        v.category !== undefined && (
          <>
            <div>
              <div className="row">
                <b>{expense.title}</b>
                <b>{money(amount)}</b>
              </div>
              <small>
                Your share · {dayjs(expense.date).format("D MMM YYYY")}
              </small>
            </div>
            {!data ? (
              options.isError ? (
                <button type="button" onClick={() => options.refetch()}>
                  Retry loading accounts and categories
                </button>
              ) : (
                <p>Loading…</p>
              )
            ) : !data.accounts.length ? (
              <Link to="/personal/accounts">Create or activate an account</Link>
            ) : !data.categories.length ? (
              <Link to="/personal/categories">
                Create or activate an expense category
              </Link>
            ) : (
              <Fields
                fields={{ category: data.categories, account: data.accounts }}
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
