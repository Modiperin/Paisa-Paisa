import "./modules/settings/backup.js";
import { reports } from "./modules/statements/routes.js";
import { mail } from "./modules/email/routes.js";
import { settings } from "./modules/settings/profile.js";
import { split } from "./modules/split/routes.js";
import { personal } from "./modules/personal/routes.js";
import express from "express";
import { ZodError } from "zod";
import { secured } from "./modules/auth/routes.js";
export function app() {
  const root = express(),
    api = secured();
  root.use("/api", api);
  api.use("/personal", personal);
  api.use("/split", split);
  api.use("/split", reports, mail);
  api.use("/settings", settings);
  // routers
  api.use((_, r) => {
    r.sendStatus(404);
  });
  api.use(((e, req, res, next) => {
    const issue = e instanceof ZodError ? e.issues[0] : null;
    const status =
      e.code === "LIMIT_FILE_SIZE"
        ? 413
        : issue
          ? 400
          : e.code === 11000
            ? 409
            : e.status || 500;
    res.status(status).json({
      error: issue
        ? issue.path.join(".") + " " + issue.message
        : status === 409
          ? "Duplicate or conflicting record"
          : e.publicMessage || "Request failed",
    });
  }) as express.ErrorRequestHandler);
  return root;
}
