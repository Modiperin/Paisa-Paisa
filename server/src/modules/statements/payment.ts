import { ensure, list } from "../../db.js";
import { qr } from "../settings/profile.js";
import type { ledger } from "../split/service.js";
export async function statementPayment(
  d: Awaited<ReturnType<typeof ledger>>,
  member: string,
  required = false,
) {
  const due = d.suggestions.find(
    (s) => s.sender === member && s.receiver === d.group.me,
  );
  if (!due) {
    ensure(!required, "No payment to you is due");
    return;
  }
  const [profile] = await list("profile");
  if (!profile?.upi) {
    ensure(!required, "Set your UPI ID in payment settings");
    return;
  }
  return { amount: due.amount, ...(await qr(due.amount, profile)) };
}
export type Payment = Awaited<ReturnType<typeof statementPayment>>;
