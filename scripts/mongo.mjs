import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import mongoose from "mongoose";
await mkdir("database", { recursive: true });
const db = spawn(
  "mongod",
  [
    "--dbpath",
    "database",
    "--bind_ip",
    "127.0.0.1",
    "--port",
    "27018",
    "--replSet",
    "rs0",
    "--oplogSize",
    "128",
  ],
  { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
);
db.on("error", () =>
  console.error(
    "Install mongod on PATH before starting the local replica set.",
  ),
);
db.on("exit", (code) => {
  if (code) process.exitCode = code;
});
let started = false;
db.stdout.on("data", async (buffer) => {
  const line = String(buffer);
  if (!started && line.includes("Waiting for connections")) {
    started = true;
    const client = new mongoose.mongo.MongoClient(
      "mongodb://127.0.0.1:27018/?directConnection=true",
    );
    try {
      const admin = client.db("admin");
      try {
        await admin.command({ replSetGetStatus: 1 });
      } catch (e) {
        if (e.code !== 94) throw e;
        await admin.command({
          replSetInitiate: {
            _id: "rs0",
            members: [{ _id: 0, host: "127.0.0.1:27018" }],
          },
        });
      }
      while (!(await admin.command({ hello: 1 })).isWritablePrimary)
        await new Promise((resolve) => setTimeout(resolve, 500));
      console.log("Local MongoDB replica set ready on 127.0.0.1:27018");
      if (process.argv.includes("--dev")) {
        console.log("Using local paisa_paisa data only. No Atlas sync.");
        const args = [process.env.npm_execpath, "run", "dev"];
        if (process.argv.includes("--server-only")) args.push("-w", "server");
        const dev = spawn(process.execPath, args, {
          windowsHide: true,
          stdio: "inherit",
          env: {
            ...process.env,
            MONGODB_URI:
              "mongodb://127.0.0.1:27018/paisa_paisa?replicaSet=rs0&directConnection=true",
          },
        });
        dev.on("exit", (code) => {
          if (code) process.exitCode = code;
          db.kill();
        });
      }
    } catch {
      console.error("Could not initialize rs0");
      db.kill();
    } finally {
      await client.close();
    }
  } else if (!started) process.stdout.write(line);
});
