import { disposable } from "../dist/server/src/tests/database.js";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
const password = randomUUID();
const email = "modiperin@nitc.ac.in";
const stop = await disposable(28166);
const api = spawn(process.execPath, ["dist/server/src/index.js"], {
  windowsHide: true,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    APP_EMAIL: email,
    APP_PASSWORD_HASH: await bcrypt.hash(password, 10),
    JWT_SECRET: randomUUID(),
    CLIENT_URL: "https://example.org",
    PORT: "5188",
    MONGODB_URI: "mongodb://127.0.0.1:28166/test?replicaSet=testing",
  },
});
try {
  let response;
  for (let i = 0; i < 60 && api.exitCode === null; i++) {
    try {
      response = await fetch("http://127.0.0.1:5188/api/auth/login", {
        method: "POST",
        headers: { "X-Paisa": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      break;
    } catch {
      await wait(200);
    }
  }
  assert.equal(response?.status, 200);
  assert.match(response.headers.get("set-cookie"), /Secure/);
  console.log(
    "Compiled API startup, bcrypt login and production Secure cookie passed",
  );
} finally {
  if (api.exitCode === null) {
    const done = once(api, "exit");
    api.kill();
    await done;
  }
  await stop();
}
