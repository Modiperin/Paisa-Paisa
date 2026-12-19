import type { RequestHandler } from "express";
import { list, today } from "../../db.js";
import { ledger } from "./service.js";
export const overview: RequestHandler = async (_, r) => {
  const groups = [];
  for (const g of (await list("groups")).sort(
    (a, b) => +b.updatedAt - +a.updatedAt,
  ))
    groups.push(await ledger(g._id));
  r.json({ groups, today: today() });
};
