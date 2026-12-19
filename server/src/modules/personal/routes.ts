import { planning } from "./planning.js";
import { overview } from "./controller.js";
import { Router } from "express";
import { crud } from "../../db.js";
import { validate } from "./service.js";
export const personal = Router();
personal.use(planning);
for (const k of [
  "accounts",
  "categories",
  "transactions",
  "budgets",
  "recurring",
])
  crud(personal, "/" + k, k, (...args) => validate(k, ...args));
personal.get(["/dashboard", "/statistics", "/calendar"], overview);
