import mongoose from "mongoose";
import { seed } from "./modules/personal/service.js";

let connecting: Promise<void> | undefined;

async function initialize() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw Error("Missing MONGODB_URI");
  await mongoose.connect(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 10000,
  });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw Error("MongoDB replica set required");
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seed();
}

// Concurrent requests on a warm function share one connection pool and startup.
export function connectDatabase() {
  if (!connecting || mongoose.connection.readyState === 0) {
    connecting = initialize().catch((error) => {
      connecting = undefined;
      throw error;
    });
  }
  return connecting;
}
