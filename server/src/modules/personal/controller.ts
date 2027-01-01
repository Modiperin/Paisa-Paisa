import type { RequestHandler } from "express";
import { list, today } from "../../db.js";
import { budgets, due, processDue } from "./planning.js";
import { dashboard } from "./service.js";
let lastCatchUp = 0;
let catchUp: Promise<void> | undefined;
export const overview: RequestHandler = async (req, r) => {
  if (process.env.VERCEL === "1" && Date.now() - lastCatchUp >= 60000) {
    catchUp ??= processDue()
      .then(() => {
        lastCatchUp = Date.now();
      })
      .finally(() => {
        catchUp = undefined;
      });
    await catchUp;
  }
  const month = String(req.query.month || today().slice(0, 7));
  const [d, plans, schedules] = await Promise.all([
    dashboard(req.query, req.query.view === "month" ? month : undefined),
    list("budgets", { month: { $lte: month } }),
    list("recurring"),
  ]);
  r.json({
    ...d,
    budgets: budgets(month, plans, d.transactions),
    recurring: schedules.map((s) => ({ ...s, next: due(s) })),
  });
};
