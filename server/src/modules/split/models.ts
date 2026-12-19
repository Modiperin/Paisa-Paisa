import { z } from "zod";
import { model, name, note, date, amount, flag, id } from "../../db.js";
const groupId = id,
  upi = z
    .string()
    .regex(/^[\w.-]+@[\w.-]+$/)
    .or(z.literal(""))
    .default("");
export { upi };
model(
  "groups",
  "split_groups",
  z.object({
    name,
    description: note,
    type: z.enum(["Trip", "Friends", "Roommates", "Family", "Event", "Other"]),
    icon: note,
    currency: z.literal("INR").default("INR"),
    date,
    end: date.or(z.literal("")).default(""),
    me: id.optional(),
    archived: flag,
  }),
);
model(
  "members",
  "split_participants",
  z.object({
    name,
    groupId,
    email: z.string().email().or(z.literal("")).default(""),
    phone: note,
    upi,
    color: note,
    archived: flag,
  }),
);
const part = z.object({ id, amount }),
  receipt = id.or(z.literal("")).default("");
model(
  "expenses",
  "split_expenses",
  z.object({
    groupId,
    title: name,
    date,
    category: note,
    amount,
    currency: z.literal("INR").default("INR"),
    notes: note,
    receipt,
    method: z.enum(["Equal", "Exact", "Percentage", "Weighted"]),
    payers: z.array(part).min(1),
    splits: z
      .array(
        z.object({
          id,
          value: z.number().int().nonnegative().max(1e12).default(1),
          amount: z.number().optional(),
        }),
      )
      .min(1),
  }),
);
model(
  "settlements",
  "split_settlements",
  z.object({
    groupId,
    date,
    sender: id,
    receiver: id,
    amount,
    method: z.enum(["Cash", "UPI", "Bank transfer", "Other"]),
    reference: note,
    notes: note,
    receipt,
  }),
);
