import { connectDatabase } from "./database.js";
import { processDue } from "./modules/personal/planning.js";
import { app } from "./app.js";
const server = app();
await connectDatabase();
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
