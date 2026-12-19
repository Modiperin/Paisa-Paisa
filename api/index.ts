import type { IncomingMessage, ServerResponse } from "node:http";
import { app } from "../server/src/app.js";
import { connectDatabase } from "../server/src/database.js";
import { processDue } from "../server/src/modules/personal/planning.js";

let api: ReturnType<typeof app> | undefined;
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status: number, error: string) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error }));
  };
  const url = new URL(req.url || "/", "https://localhost");
  // Accept either the original URL or the internal rewrite, retaining filters.
  if (url.pathname === "/api" || url.pathname === "/api/") {
    const route = url.searchParams.get("__route");
    if (!route || !/^[a-zA-Z0-9/-]+$/.test(route))
      return fail(404, "Unknown API route");
    url.pathname = "/api/" + route;
  }
  url.searchParams.delete("__route");
  req.url = url.pathname + url.search;
  const cron = url.pathname === "/api/cron/daily";
  const secret = process.env.CRON_SECRET;
  if (
    cron &&
    (req.method !== "GET" ||
      !secret ||
      req.headers.authorization !== "Bearer " + secret)
  )
    return fail(401, "Unauthorized");
  try {
    api ??= app();
    await connectDatabase();
    if (cron) {
      await processDue();
      res.statusCode = 204;
      res.end();
      return;
    }
    api(req, res);
  } catch {
    fail(
      503,
      "Service unavailable. Check server configuration and database connectivity.",
    );
  }
}
