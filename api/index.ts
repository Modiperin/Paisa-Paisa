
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

  let stage = "Initialization";

  try {
    stage = "Express initialization";
    console.log("[API] Initializing Express application");

    api ??= app();

    console.log("[API] Express application initialized");

    stage = "MongoDB connection";
    console.log("[API] Connecting to MongoDB");

    await connectDatabase();

    console.log("[API] MongoDB connected successfully");

    if (cron) {
      stage = "Cron execution";
      await processDue();
      res.statusCode = 204;
      res.end();
      return;
    }

    stage = "Request handling";
    console.log("[API] Handling:", req.method, url.pathname);

    api(req, res);

  } catch (error) {
  console.error("[API] Failed at stage:", stage);

  if (error instanceof Error) {
    console.error("[API] Error name:", error.name);
    console.error("[API] Error message:", error.message);
    console.error("[API] Error stack:", error.stack);
  } else {
    console.error("[API] Unexpected error type");
  }

  if (!res.headersSent) {
    fail(
      503,
      "Service unavailable. Check server configuration and database connectivity.",
    );
  } else if (!res.writableEnded) {
    res.end();
  }
  }
}