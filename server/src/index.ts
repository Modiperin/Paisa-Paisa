import { seed } from "./modules/personal/service.js";
import { processDue } from "./modules/personal/planning.js";
import mongoose from "mongoose";
import { app } from "./app.js";
const server = app();
await mongoose.connect(process.env.MONGODB_URI!);
const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
if (!hello.setName) throw Error("MongoDB replica set required");
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
await seed();
await processDue();
setInterval(
  () => processDue().catch(() => console.error("Recurring run failed")),
  60000,
);
const port = Number(process.env.PORT || 5000);
server.listen(port, "127.0.0.1", () => {
  console.log(
    `MongoDB connected. Backend listening on http://127.0.0.1:${port}/api`,
  );
});
