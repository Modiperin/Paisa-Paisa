// Run after npm run build. Never connect to a configured database.
const start = performance.now();
const { app } = await import("../dist/server/src/app.js");
console.log("Cold app import ms", Math.round(performance.now() - start));
const { disposable } = await import("../dist/server/src/tests/database.js");
const { models, uuid } = await import("../dist/server/src/db.js");
const { default: mongoose } = await import("mongoose");
const { default: express } = await import("express");
const { chromium } = await import("@playwright/test");
const origin = "http://127.0.0.1:5189";
const credentials = { email: "modiperin@nitc.ac.in", password: uuid() };
Object.assign(process.env, {
  APP_EMAIL: credentials.email,
  APP_PASSWORD: credentials.password,
  APP_PASSWORD_HASH: "",
  JWT_SECRET: uuid(),
  NODE_ENV: "test",
  CLIENT_URL: origin,
  VERCEL: "0",
  SPLIT_CONTACTS_JSON: "[]",
});
const stop = await disposable(28169);
let server, browser;
try {
  const groups = Array.from({ length: 20 }, (_, i) => ({
    _id: uuid(),
    name: "Group " + i,
    date: "2026-12-01",
    type: "Trip",
    me: uuid(),
  }));
  const members = groups.flatMap((g) =>
    [g.me, uuid(), uuid(), uuid()].map((_id, i) => ({
      _id,
      name: i ? "Friend " + i : "Me",
      groupId: g._id,
    })),
  );
  const expenses = groups.flatMap((g) =>
    Array.from({ length: 60 }, (_, i) => ({
      groupId: g._id,
      title: "Meal " + i,
      date: "2026-12-01",
      method: "Equal",
      amount: 40000,
      payers: [{ id: g.me, amount: 40000 }],
      notes: "Test meal",
      splits: members
        .filter((m) => m.groupId === g._id)
        .map((m) => ({ id: m._id, amount: 10000 })),
    })),
  );
  await models.groups.insertMany(groups);
  await models.members.insertMany(members);
  await models.expenses.insertMany(expenses);
  const groupId = groups[0]._id;
  const plan = await models.expenses
    .find({ groupId })
    .explain("executionStats");
  const { totalDocsExamined, totalKeysExamined, executionTimeMillis } =
    plan.executionStats;
  console.log("Group expenses", {
    totalDocsExamined,
    totalKeysExamined,
    executionTimeMillis,
  });
  server = app()
    .use(express.static("client/dist"))
    .use((_, r) => r.sendFile("index.html", { root: "client/dist" }))
    .listen(5189, "127.0.0.1");
  const login = await fetch(origin + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Paisa": "1" },
    body: JSON.stringify(credentials),
  });
  if (!login.ok) throw Error("Login failed");
  const cookie = login.headers.get("set-cookie").split(";")[0];
  let finds = 0;
  mongoose.set("debug", (_, op) => {
    if (op === "find" || op === "findOne") finds++;
  });
  async function measure(name, n, fn) {
    const times = [];
    for (let i = 0; i <= n; i++) {
      const t = performance.now();
      await fn(i);
      if (i) times.push(performance.now() - t);
    }
    console.log(
      name,
      "median ms",
      +times.sort((a, b) => a - b)[Math.floor(n / 2)].toFixed(2),
    );
  }
  for (const query of ["?groupId=" + groupId, "?view=summary"]) {
    let bytes;
    await measure(
      query.includes("groupId") ? "Group GET" : "Summary GET",
      11,
      async () => {
        finds = 0;
        const res = await fetch(origin + "/api/split/dashboard" + query, {
          headers: { cookie },
        });
        const body = await res.text();
        if (
          !res.ok ||
          !JSON.parse(body).groups.some((g) => g.group._id === groupId)
        )
          throw Error("Missing group");
        bytes = Buffer.byteLength(body);
      },
    );
    console.log({ finds, bytes });
  }
  await measure("Ledger Mongo reads", 11, async () => {
    const { ledger } =
      await import("../dist/server/src/modules/split/service.js");
    await ledger(groupId);
  });
  browser = await chromium.launch(
    process.platform === "win32" ? { channel: "msedge" } : {},
  );
  let page;
  await measure("Cold browser group navigation", 5, async () => {
    if (page) await page.context().close();
    page = await browser.newPage();
    await page.context().addCookies([
      {
        name: "session",
        value: cookie.slice(8),
        url: origin,
        httpOnly: true,
      },
    ]);
    await page.goto(origin + "/split/groups/" + groupId, {
      waitUntil: "commit",
    });
    await page
      .getByRole("button", { name: "Add member" })
      .waitFor({ timeout: 10000 });
  });
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls++;
  });
  const times = [];
  for (let i = 0; i < 8; i++) {
    await page.getByRole("button", { name: "Add member" }).click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByLabel("name", { exact: true }).fill("New " + i);
    calls = 0;
    const t = performance.now();
    await dialog.getByText("Save", { exact: true }).press("Enter");
    await page
      .getByRole("rowheader", { name: new RegExp("^New " + i) })
      .waitFor({ timeout: 10000 });
    await dialog.waitFor({ state: "hidden" });
    if (i) times.push(performance.now() - t);
  }
  console.log(
    "Member save to visible median ms",
    times.sort((a, b) => a - b)[3].toFixed(2),
    { calls },
  );
  await browser.close();
  browser = undefined;
  const accounts = Array.from({ length: 10 }, (_, i) => ({
    _id: uuid(),
    name: "Bank " + i,
    type: "Bank account",
    opening: 0,
    date: "2026-01-01",
  }));
  const categories = Array.from({ length: 10 }, (_, i) => ({
    _id: uuid(),
    name: "Category " + i,
    type: "Expense",
  }));
  await models.accounts.insertMany(accounts);
  await models.categories.insertMany(categories);
  await models.transactions.insertMany(
    Array.from({ length: 4800 }, (_, i) => ({
      title: "Meal " + (i % 50),
      type: "Expense",
      amount: 1200,
      account: accounts[i % 10]._id,
      category: categories[Math.floor(i / 10) % 10]._id,
      date: "2026-" + String(1 + Math.floor(i / 400)).padStart(2, "0") + "-01",
    })),
  );
  const category = categories[0]._id;
  const account = accounts[0]._id;
  const accountsPlan = await models.transactions
    .find({
      $or: [{ account }, { destination: account }],
      date: { $gte: "2026-12-01", $lte: "2026-12-31" },
    })
    .explain("executionStats");
  console.log(
    "Account and date",
    accountsPlan.executionStats.totalDocsExamined,
    accountsPlan.executionStats.totalKeysExamined,
    accountsPlan.executionStats.executionTimeMillis,
  );
  const stats = (
    await models.transactions
      .find({ category, date: { $gte: "2026-12-01", $lte: "2026-12-31" } })
      .explain("executionStats")
  ).executionStats;
  console.log(
    "Category and date",
    stats.totalDocsExamined,
    stats.totalKeysExamined,
    stats.executionTimeMillis,
  );
  for (const path of [
    "dashboard?month=2026-12&view=month",
    "export?format=csv&category=" + category + "&from=2026-12-01&to=2026-12-31",
  ]) {
    let bytes;
    await measure(path.split("?")[0], 7, async () => {
      const res = await fetch(origin + "/api/personal/" + path, {
        headers: { cookie },
      });
      if (!res.ok) throw Error("Personal request failed");
      bytes = (await res.arrayBuffer()).byteLength;
    });
    console.log({ bytes });
  }
} finally {
  await browser?.close();
  server?.close();
  await stop();
}
