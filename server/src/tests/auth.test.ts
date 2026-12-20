import { it, expect } from "vitest";
import request from "supertest";
import { app } from "../app.js";
it("accepts a trailing slash in CLIENT_URL without weakening origin or CSRF checks", async () => {
  const origin = "https://example.vercel.app";
  const credentials = { email: "modiperin@nitc.ac.in", password: "test" };
  Object.assign(process.env, {
    CLIENT_URL: origin + "/",
    APP_EMAIL: credentials.email,
    JWT_SECRET: "x".repeat(40),
    APP_PASSWORD: credentials.password,
  });
  const api = request(app());
  await api
    .post("/api/auth/login")
    .set("Origin", origin)
    .send(credentials)
    .expect(403);
  await api
    .post("/api/auth/login")
    .set("Origin", origin + ".example.org")
    .set("X-Paisa", "1")
    .send(credentials)
    .expect(403);
  await api
    .post("/api/auth/login")
    .set("Origin", origin)
    .set("X-Paisa", "1")
    .send(credentials)
    .expect("Access-Control-Allow-Origin", origin)
    .expect(200);
});
it("protects reads and writes and clears the cookie", async () => {
  Object.assign(process.env, {
    CLIENT_URL: "http://localhost:5173",
    APP_EMAIL: "modiperin@nitc.ac.in",
    JWT_SECRET: "x".repeat(40),
    APP_PASSWORD: "test",
  });
  const a = request.agent(app());
  await a.get("/api/split/contacts").expect(401);
  await a.get("/api/personal/dashboard").expect(401);
  await a.post("/api/auth/login").expect(403);
  await a
    .post("/api/auth/login")
    .set("X-Paisa", "1")
    .send({ email: process.env.APP_EMAIL, password: "test" })
    .expect(200);
  expect((await a.get("/api/auth/me")).body.email).toBe(process.env.APP_EMAIL);
  await a.post("/api/auth/logout").set("X-Paisa", "1").expect(200);
  await a.get("/api/auth/me").expect(401);
});
