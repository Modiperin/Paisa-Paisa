import mongoose from "mongoose";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
export async function disposable(port = 28164) {
  const dir = await mkdtemp(join(tmpdir(), "paisa-"));
  const child = spawn(
    "mongod",
    [
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--dbpath",
      dir,
      "--replSet",
      "testing",
      "--oplogSize",
      "50",
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
  );
  async function stop() {
    await mongoose.disconnect();
    if (child.exitCode === null && child.pid) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
  try {
    await new Promise<void>((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", () => reject(Error("Test mongod exited")));
      child.stdout.on("data", (s) => {
        if (String(s).includes("Waiting for connections")) resolve();
      });
    });
    const uri = "mongodb://127.0.0.1:" + port + "/test?directConnection=true";
    const client = await mongoose.mongo.MongoClient.connect(uri);
    await client.db("admin").command({
      replSetInitiate: {
        _id: "testing",
        members: [{ _id: 0, host: "127.0.0.1:" + port }],
      },
    });
    await client.close();
    await mongoose.connect(
      uri.replace("directConnection=true", "replicaSet=testing"),
    );
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    return stop;
  } catch (e) {
    await stop();
    throw e;
  }
}
