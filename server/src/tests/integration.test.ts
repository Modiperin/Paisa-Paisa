import QR from "qrcode";
import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import { it, expect, vi } from "vitest";
import request from "supertest";
import { app } from "../app.js";
import { disposable } from "./database.js";
import { processDue } from "../modules/personal/planning.js";
it("keeps personal and shared ledgers independent across real writes", async () => {
  const stop = await disposable();
  try {
    const email = "modiperin@nitc.ac.in";
    Object.assign(process.env, {
      CLIENT_URL: "http://localhost:5173",
      APP_EMAIL: email,
      JWT_SECRET: "x".repeat(40),
      APP_PASSWORD: "test",
    });
    const a = request.agent(app());
    async function send(
      path: string,
      data: any = {},
      method: "post" | "patch" | "delete" = "post",
    ) {
      const r = await a[method]("/api/" + path)
        .set("X-Paisa", "1")
        .send(data);
      expect(r.status, path + JSON.stringify(r.body)).toBeLessThan(300);
      return r.body;
    }
    async function get(path: string) {
      return (await a.get("/api/" + path).expect(200)).body;
    }
    await send("auth/login", { email, password: "test" });
    const date = "2026-12-19",
      type = "Expense";
    const account = (
      await send("personal/accounts", { name: "Cash", type: "Cash", date })
    )._id;
    const category = (
      await send("personal/categories", { name: "Coffee", type })
    )._id;
    await send("personal/budgets", {
      name: "Plan",
      month: "2026-12",
      amount: 100000,
    });
    const group = await send("split/groups", {
      name: "Trip",
      type: "Trip",
      date,
    });
    const path = "split/groups/" + group._id + "/";
    const m = await send(path + "members", {
      name: "Friend",
      email: "friend@example.org",
    });
    const balances = () => get(path + "balances");
    const initial = await balances();
    const personal = () => get("personal/dashboard?month=2026-12");
    const image = await QR.toBuffer("attachment fixture");
    const upload = await a
      .post("/api/settings/files")
      .set("X-Paisa", "1")
      .attach("file", image, "receipt.png")
      .expect(200);
    await a
      .post("/api/settings/files")
      .set("X-Paisa", "1")
      .attach("file", Buffer.from("wrong format"), "receipt.png")
      .expect(400);
    const receipt = upload.body._id;
    await request(app())
      .get("/api/settings/files/" + receipt)
      .expect(401);
    const tx = {
      receipt,
      title: "Coffee",
      account,
      category,
      amount: 50000,
      date,
      type,
    };
    const t = await send("personal/transactions", tx);
    expect(await balances()).toEqual(initial);
    const before = await personal();
    expect(before.expense).toBe(50000);
    expect(before.budgets[0].spent).toBe(50000);
    const otherMonth = await get("personal/dashboard?view=month&month=2027-01");
    expect(otherMonth.transactions).toEqual([]);
    expect(otherMonth.accounts).toEqual(before.accounts);
    expect(otherMonth.expenseTitles).toEqual(["Coffee"]);
    const filteredCsv = await a
      .get(
        "/api/personal/export?format=csv&from=2027-01-01&category=" + category,
      )
      .expect(200);
    expect(filteredCsv.text ?? filteredCsv.body.toString()).not.toContain(
      "Coffee",
    );
    await a.get("/api/personal/export?format=csv").expect(200);
    await a.get("/api/personal/export?format=xlsx").expect(200);
    const onlyPersonal = await get("settings/backup?scope=personal");
    expect(onlyPersonal.data.files).toHaveLength(1);
    expect(onlyPersonal.data.groups).toBeUndefined();
    expect((await get("settings/backup?scope=split")).data.files).toHaveLength(
      0,
    );
    await a
      .post("/api/personal/transactions")
      .set("X-Paisa", "1")
      .send({ ...tx, type: "Transfer", destination: account })
      .expect(400);
    const e = await send(path + "expenses", {
      title: "Food",
      notes: "Lunch at the beach",
      receipt,
      amount: 120000,
      date,
      method: "Equal",
      payers: [{ id: group.me, amount: 120000 }],
      splits: [{ id: m._id }, { id: group.me }],
    });
    expect((await balances()).map((b: any) => b.net).sort()).toEqual([
      -60000, 60000,
    ]);
    expect(await personal()).toEqual(before);
    await a
      .post("/api/" + path + "settlements")
      .set("X-Paisa", "1")
      .send({ date, amount: 1, method: "Cash", sender: m._id, receiver: m._id })
      .expect(400);
    await a
      .post("/api/" + path + "expenses")
      .set("X-Paisa", "1")
      .send({ ...e, payers: [{ id: account, amount: e.amount }] })
      .expect(400);
    const s = await send(path + "settlements", {
      date,
      amount: 10000,
      method: "Cash",
      sender: m._id,
      receiver: group.me,
    });
    expect(await personal()).toEqual(before);
    expect((await get(path + "suggested-settlements"))[0].amount).toBe(50000);
    const compact = await get("split/dashboard?view=summary");
    expect(compact.groups[0]).toMatchObject({
      memberCount: 2,
      pending: 1,
      total: 120000,
      net: 50000,
    });
    expect(compact.recent[0]).toMatchObject({
      groupId: group._id,
      title: "Food",
    });
    expect(compact.groups[0]).not.toHaveProperty("expenses");
    const scoped = await get("split/dashboard?groupId=" + group._id);
    expect(scoped.groups).toEqual((await get("split/dashboard")).groups);
    expect(scoped.groups[0].balances).toEqual(await balances());
    const duplicate = await send(path + "duplicate");
    const duplicated = (await get("split/dashboard?groupId=" + duplicate._id))
      .groups;
    expect(duplicated).toHaveLength(1);
    expect(duplicated[0].members).toHaveLength(2);
    expect(duplicated[0].members.map((m: any) => m._id)).toContain(
      duplicated[0].group.me,
    );
    expect(duplicated[0].total).toBe(0);
    await send("split/groups/" + duplicate._id, {}, "delete");
    const pdf = await a.get("/api/" + path + "reports/pdf").expect(200);
    expect(pdf.headers["content-type"]).toContain("pdf");
    const book = new ExcelJS.Workbook();
    const xlsx = await a
      .get("/api/" + path + "reports/excel")
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    await book.xlsx.load(xlsx.body);
    expect(book.worksheets.length).toBe(7);
    expect(
      book.getWorksheet("Settlement Instructions")!.getCell("C2").value,
    ).toBe(500);
    await send(
      "settings/payment-profile",
      { upi: "owner@upi", name: "Owner", mode: "Generated" },
      "patch",
    );
    const url = path + "members/" + m._id + "/email/";
    const preview = await send(url + "preview", { request: true });
    expect(preview.text).toContain("Friend pays Owner INR 500.00");
    expect(preview.payment.uri).toContain("pa=owner%40upi&pn=Owner&am=500.00");
    const rejected = {
      code: "EAUTH",
      responseCode: 535,
      message: "private provider details",
    };
    const sendMail = vi.fn().mockResolvedValue({ messageId: "test" });
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail,
      verify: vi.fn().mockRejectedValue(rejected),
    } as any);
    Object.assign(process.env, {
      SMTP_HOST: "test",
      SMTP_USER: "test",
      SMTP_PASS: "test",
      SMTP_FROM_EMAIL: "test@example.org",
    });
    const failure = await a
      .post("/api/settings/email/test")
      .set("X-Paisa", "1")
      .expect(502);
    expect(failure.body.error).toContain("SMTP login rejected");
    expect(failure.body.error).not.toContain(rejected.message);
    const failedPreview = await send(url + "preview", {});
    sendMail.mockRejectedValueOnce(rejected);
    await a
      .post("/api/" + url + "send")
      .set("X-Paisa", "1")
      .send({ ...failedPreview, confirm: true })
      .expect(502);
    expect((await get(path + "email-history"))[0].reason).toBe(
      failure.body.error,
    );
    sendMail.mockClear();
    await send(url + "send", {
      ...preview,
      request: true,
      confirm: true,
      excel: true,
    });
    await a
      .post("/api/" + url + "send")
      .set("X-Paisa", "1")
      .send({ ...preview, request: true, confirm: true })
      .expect(409);
    expect(sendMail.mock.calls[0][0].attachments.length).toBe(3);
    expect((await get(path + "suggested-settlements"))[0].amount).toBe(50000);
    const content = await get("settings/backup?scope=all");
    expect((await send("settings/backup", { content })).expenses).toBe(1);
    for (const mode of ["merge", "replace"])
      await send("settings/backup", { content, mode, confirm: true });
    expect((await get(path + "suggested-settlements"))[0].amount).toBe(50000);
    const payments = "personal/split-imports/" + group._id + "/settlements/";
    const bank = await send("personal/accounts", {
      name: "Bank",
      type: "Bank account",
      date,
    });
    const selection = { category, account: bank._id, date: "2026-12-20" };
    await a
      .post("/api/" + payments + s._id)
      .set("X-Paisa", "1")
      .send(selection)
      .expect(404);
    await send(path + "settlements/" + s._id, { amount: 20000 }, "patch");
    await send(path + "settlements/" + s._id, {}, "delete");
    await send(
      path + "expenses/" + e._id,
      { title: "Meal", payers: [{ id: m._id, amount: e.amount }] },
      "patch",
    );
    const importPath = "personal/split-imports/" + group._id;
    const outgoing = await send(path + "settlements", {
      date,
      amount: 12345,
      method: "UPI",
      sender: group.me,
      receiver: m._id,
    });
    const paymentPath = payments + outgoing._id;
    const afterPayment = await balances();
    expect((await personal()).expense).toBe(before.expense);
    const archived = await send("personal/accounts", {
      name: "Inactive",
      type: "Cash",
      archived: true,
      date,
    });
    const options = await get(importPath);
    expect(options.accounts.map((a: any) => a._id).sort()).toEqual(
      [bank._id, account].sort(),
    );
    for (const invalid of [
      { amount: 1 },
      { date: "invalid" },
      { account: archived._id },
    ])
      await a
        .post("/api/" + paymentPath)
        .set("X-Paisa", "1")
        .send({ ...selection, ...invalid })
        .expect(400);
    const importedPayment = await send(paymentPath, selection);
    expect(importedPayment).toMatchObject({
      ...selection,
      type,
      amount: 12345,
      title: "Settlement to Friend",
      method: "UPI",
    });
    expect((await personal()).expense).toBe(before.expense + 12345);
    expect((await get(importPath)).imported).toContain(
      "settlements/" + outgoing._id,
    );
    await a
      .post("/api/" + paymentPath)
      .set("X-Paisa", "1")
      .send(selection)
      .expect(409);
    expect(await balances()).toEqual(afterPayment);
    await send(path + "settlements/" + outgoing._id, {}, "delete");
    expect(
      (await get("personal/transactions/" + importedPayment._id)).amount,
    ).toBe(12345);
    await send("personal/transactions/" + importedPayment._id, {}, "delete");
    const copyPath = importPath + "/" + e._id;
    const unchanged = await balances();
    const copy = await send(copyPath, { category, account });
    expect(copy).toMatchObject({
      title: "Meal",
      notes: e.notes,
      receipt,
      date,
      amount: 60000,
      type,
      category,
      account,
    });
    expect((await get(importPath)).imported).toEqual([e._id]);
    await a
      .post("/api/" + copyPath)
      .set("X-Paisa", "1")
      .send({ category, account })
      .expect(409);
    expect(await balances()).toEqual(unchanged);
    await send(path + "expenses/" + e._id, {}, "delete");
    expect((await get("personal/transactions/" + copy._id)).amount).toBe(60000);
    await send("personal/transactions/" + copy._id, {}, "delete");
    expect((await get(importPath)).imported).toEqual([]);
    await send(path + "members/" + m._id, { name: "Guest" }, "patch");
    await send(path + "members/" + m._id, {}, "delete");
    await send(path.slice(0, -1), { name: "Journey" }, "patch");
    await send(path.slice(0, -1), {}, "delete");
    expect((await get("split/dashboard?groupId=" + group._id)).groups).toEqual(
      [],
    );
    await send("personal/transactions/" + t._id, { amount: 200 }, "patch");
    await send("personal/transactions/" + t._id, {}, "delete");
    expect((await personal()).expense).toBe(0);
    await send("personal/recurring", {
      ...tx,
      date: "2020-01-01",
      frequency: "Daily",
      end: "2020-01-01",
    });
    await processDue();
    await processDue();
    expect((await personal()).transactions.length).toBe(1);
    const trip = await send("split/groups", {
      name: "Four",
      type: "Friends",
      date,
    });
    const base = "split/groups/" + trip._id + "/";
    const ids = [trip.me];
    for (const name of ["B", "C", "D"])
      ids.push(
        (await send(base + "members", { name, email: name + "@example.org" }))
          ._id,
      );
    const [owner, second] = ids;
    await send(base + "expenses", {
      title: "Hotel",
      date,
      method: "Equal",
      amount: 400000,
      payers: [
        { id: owner, amount: 300000 },
        { id: second, amount: 100000 },
      ],
      splits: ids.map((id) => ({ id })),
    });
    await send(base + "expenses", {
      title: "Travel",
      date,
      method: "Equal",
      amount: 150000,
      payers: [{ id: second, amount: 150000 }],
      splits: [{ id: owner }],
    });
    const four = await get(base + "balances");
    expect(ids.map((id) => four.find((x: any) => x.id === id).net)).toEqual([
      50000, 150000, -100000, -100000,
    ]);
    const suggestions = await get(base + "suggested-settlements");
    expect(suggestions.length).toBe(3);
    const debtor = suggestions.find((x: any) => x.receiver === owner).sender;
    const req = base + "members/" + debtor + "/email/";
    await send(
      "settings/payment-profile",
      { upi: "owner@upi", name: "Owner", mode: "Generated", image: receipt },
      "patch",
    );
    const payment = await send(req + "preview", { request: true });
    expect(payment.amount).toBe(50000);
    expect(payment.payment.uri).toContain("am=500.00");
    const statement = await send(req + "preview", {});
    expect(statement.payment.image).toBe(
      "data:image/png;base64," + image.toString("base64"),
    );
    expect(payment.payment).toEqual(statement.payment);
    expect(statement.text).toContain("owner@upi");
    const other = ids.slice(2).find((id) => id !== debtor);
    expect(
      (await send(base + "members/" + other + "/email/preview", {})).payment,
    ).toBeUndefined();
    await send(req + "send", { ...statement, confirm: true });
    const delivered = sendMail.mock.calls.at(-1)![0];
    expect(delivered.attachments[0].content.equals(image)).toBe(true);
    expect(delivered.text).toContain("pays Owner INR 500.00");
    expect(delivered.html).toContain("pays Owner INR 500.00");
    expect(delivered.html).toContain("cid:payment@paisa");
    expect(delivered.attachments[1].content.toString("latin1")).toContain(
      "/Subtype /Image",
    );
    const download = await a.get("/api/" + base + "reports/pdf").expect(200);
    // Compare page streams, excluding creation timestamps and PDF file IDs.
    const pages = (file: Buffer) =>
      Array.from(
        file.toString("latin1").matchAll(/\bstream\n([\s\S]*?)\nendstream/g),
        (m) => m[1],
      );
    const expected = pages(download.body);
    expect(expected.length).toBeGreaterThan(0);
    for (const recipient of [debtor, other]) {
      const route = base + "members/" + recipient + "/email/";
      const preview = await send(route + "preview", { groupPdf: true });
      await send(route + "send", { ...preview, confirm: true });
      const email = sendMail.mock.calls.at(-1)![0];
      expect(email.to).toBe(preview.email);
      expect(email.cc).toBeUndefined();
      expect(email.bcc).toBeUndefined();
      const file = email.attachments.find(
        (x: any) => x.filename === "group-report.pdf",
      );
      expect(pages(file.content)).toEqual(expected);
      expect(email.html.includes("cid:payment@paisa")).toBe(
        recipient === debtor,
      );
    }
    expect(
      (await get(base + "email-history")).filter((x: any) => x.groupPdf),
    ).toHaveLength(2);
    await a
      .post("/api/" + req + "send")
      .set("X-Paisa", "1")
      .send({ ...statement, groupPdf: true, confirm: true })
      .expect(400);
    await send(base + "settlements", {
      date,
      amount: 25000,
      sender: debtor,
      receiver: owner,
      method: "UPI",
    });
    await a
      .post("/api/" + req + "send")
      .set("X-Paisa", "1")
      .send({ ...payment, request: true, confirm: true })
      .expect(400);
    expect(sendMail).toHaveBeenCalledTimes(4);
  } finally {
    await stop();
  }
}, 60000);
