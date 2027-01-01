import { z } from "zod";
import { model, name, note, date, amount, flag, id } from "../../db.js";
const common = {
  name,
  icon: z.string().max(20).default("💰"),
  color: z.string().default("#047857"),
  archived: flag,
};
model(
  "accounts",
  "personal_accounts",
  z.object({
    ...common,
    type: z.enum([
      "Cash",
      "Bank account",
      "Digital wallet",
      "Credit card",
      "Other",
    ]),
    opening: z.number().int().min(-1e12).max(1e12).default(0),
    date,
    description: note,
  }),
);
model(
  "categories",
  "personal_categories",
  z.object({
    ...common,
    type: z.enum(["Income", "Expense"]),
    subcategories: note,
  }),
);
export const transaction = z.object({
  title: name,
  amount,
  date,
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .or(z.literal(""))
    .default(""),
  type: z.enum(["Income", "Expense", "Transfer"]),
  account: id,
  destination: id.or(z.literal("")).default(""),
  category: id.or(z.literal("")).default(""),
  subcategory: note,
  method: note,
  notes: note,
  receipt: id.or(z.literal("")).default(""),
});
model(
  "transactions",
  "personal_transactions",
  transaction.extend({ occurrence: z.string().optional() }),
  { occurrence: 1 },
  [
    { category: 1, date: -1 },
    { account: 1, date: -1 },
    { destination: 1, date: -1 },
  ],
);
