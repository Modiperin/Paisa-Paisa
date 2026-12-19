import type { RequestHandler } from "express";
import { list, today } from "../../db.js";
import { budgets, due, processDue } from "./planning.js";
import { dashboard } from "./service.js";
let lastCatchUp = 0;
export const overview: RequestHandler = async (req, r) => {
  if (process.env.VERCEL === "1" && Date.now() - lastCatchUp >= 60000) {
    await processDue();
    lastCatchUp = Date.now();
  }
  const d = await dashboard(req.query);
  const month = String(req.query.month || today().slice(0, 7));
  r.json({
    ...d,
    budgets: budgets(month, await list("budgets"), d.transactions),
    recurring: (await list("recurring")).map((s) => ({ ...s, next: due(s) })),
  });
};
