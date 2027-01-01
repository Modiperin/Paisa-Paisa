import { it, expect, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { disposable } from "./database.js";
import handler from "../../../api/index.js";

it("handles hosted API routes, forwarded requests, protected cron and PDF downloads", async () => {
  const stop = await disposable(28167);
  try {
    await mongoose.disconnect();
    const email = "modiperin@nitc.ac.in",
      origin = "https://example.vercel.app",
      password = randomUUID(),
      cron = randomUUID();
    for (const [k, v] of Object.entries({
      APP_EMAIL: email,
      APP_PASSWORD: password,
      APP_PASSWORD_HASH: "",
      JWT_SECRET: randomUUID(),
      CRON_SECRET: cron,
      CLIENT_URL: "",
      VERCEL: "1",
      SPLIT_CONTACTS_JSON: "",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "example.vercel.app",
      MONGODB_URI: "mongodb://127.0.0.1:28167/test?replicaSet=testing",
    }))
      vi.stubEnv(k, v);
    const api = request(handler);
    await api.get("/api/cron/daily").expect(401);
    await Promise.all([
      api.get("/api/auth/me").expect(401),
      api
        .get("/api?__route=cron%2Fdaily")
        .set("Authorization", "Bearer " + cron)
        .expect(204),
    ]);
    const login = await api
      .post("/api?__route=auth/login")
      .set("Origin", origin)
      .set("x-forwarded-for", "192.0.2.1")
      .set("X-Paisa", "1")
      .send({ email, password })
      .expect(200);
    const session = login.headers["set-cookie"][0];
    expect(session).toContain("Secure");
    const cookie = session.split(";")[0];
    const dashboard = await api
      .get("/api?__route=personal/dashboard&month=2026-12")
      .set("Cookie", cookie)
      .expect(200);
    expect(dashboard.body.categories).toHaveLength(22);
    const trip = await api
      .post("/api/split/groups")
      .set("Cookie", cookie)
      .set("X-Paisa", "1")
      .send({ name: "Hosted", date: "2026-01-01", type: "Trip" })
      .expect(201);
    const contact = { name: "Saved Friend", email: "saved@example.org" };
    for (const member of [contact, { name: "Inactive", archived: true }]) {
      await api
        .post("/api/split/groups/" + trip.body._id + "/members")
        .set("Cookie", cookie)
        .set("X-Paisa", "1")
        .send(member)
        .expect(201);
    }
    const suggestions = () =>
      api.get("/api?__route=split/contacts").set("Cookie", cookie).expect(200);
    expect((await suggestions()).body).toEqual([]);
    const listed = { name: "Listed Friend", email: "listed@example.org" };
    vi.stubEnv(
      "SPLIT_CONTACTS_JSON",
      JSON.stringify([listed, { name: "Optional" }]),
    );
    expect((await suggestions()).body).toEqual([
      listed,
      { name: "Optional", email: "" },
    ]);
    await api
      .get("/api?__route=split/groups/" + trip.body._id + "/reports/pdf")
      .set("Cookie", cookie)
      .expect("Content-Type", /pdf/)
      .expect(200);
  } finally {
    vi.unstubAllEnvs();
    await stop();
  }
}, 60000);
