import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { timingSafeEqual, createHash } from "node:crypto";
export function secured() {
  const {
    APP_EMAIL: email,
    APP_PASSWORD: password,
    APP_PASSWORD_HASH: hash,
    JWT_SECRET: key,
    JWT_EXPIRES_IN: ttl = "24h",
    CLIENT_URL,
    NODE_ENV,
  } = process.env;
  const hosted = process.env.VERCEL === "1";
  const domain =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  const configuredUrl =
    CLIENT_URL?.trim() || (hosted && domain ? "https://" + domain : undefined);
  if (
    !email ||
    email !== "modiperin@nitc.ac.in" ||
    !key ||
    key.length < 32 ||
    !(hash || password) ||
    !configuredUrl
  )
    throw Error(
      "Configure APP_EMAIL, password, CLIENT_URL and a 32+ character JWT_SECRET",
    );
  // Browsers send scheme, host and port without a trailing slash.
  const url = URL.parse(configuredUrl);
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error("CLIENT_URL must be an HTTP or HTTPS origin");
  const origin = url.origin;
  const app = express(),
    secure = hosted || NODE_ENV === "production";
  if (hosted) app.set("trust proxy", 1);
  if (secure && !origin.startsWith("https://")) throw Error("HTTPS required");
  app.use(helmet(), cors({ origin, credentials: true }), cookieParser());
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      (req.headers.origin && req.headers.origin !== origin) ||
      (req.method !== "GET" && req.get("X-Paisa") !== "1")
    )
      return void res.sendStatus(403);
    next();
  });
  app.use("/settings/backup", express.json({ limit: "32mb" }));
  app.use(express.json({ limit: "256kb" }));
  const digest = (s: string) => createHash("sha256").update(s).digest();
  app.post(
    "/auth/login",
    rateLimit({ windowMs: 900000, limit: 10, skipSuccessfulRequests: true }),
    async (req, res) => {
      const input = z
        .object({
          email: z.string().email(),
          password: z.string().min(1).max(256),
        })
        .parse(req.body);
      if (
        input.email !== email ||
        !(hash
          ? await bcrypt.compare(input.password, hash)
          : timingSafeEqual(digest(input.password), digest(password!)))
      )
        return void res
          .status(401)
          .json({ error: "Incorrect email or password" });
      res
        .cookie(
          "session",
          jwt.sign({ email }, key, {
            expiresIn: ttl as jwt.SignOptions["expiresIn"],
          }),
          { httpOnly: true, secure, sameSite: "strict", path: "/api" },
        )
        .json({ email });
    },
  );
  app.use((req, res, next) => {
    try {
      if (
        (
          jwt.verify(req.cookies.session, key, {
            algorithms: ["HS256"],
          }) as jwt.JwtPayload
        ).email === email
      )
        return next();
    } catch {}
    res.status(401).json({ error: "Please sign in" });
  });
  app.get("/auth/me", (_, r) => {
    r.json({ email });
  });
  app.post("/auth/logout", (_, r) => {
    r.clearCookie("session", { path: "/api" }).json({ ok: true });
  });
  return app;
}
