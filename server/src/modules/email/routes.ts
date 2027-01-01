import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  id,
  ensure,
  model,
  models,
  list,
  name,
  note,
  flag,
  uuid,
} from "../../db.js";
import { statementPayment } from "../statements/payment.js";
import { settings } from "../settings/profile.js";
import { report, rupees, statementLedger } from "../statements/routes.js";
model(
  "logs",
  "split_email_logs",
  z.object({
    groupId: id,
    participant: id,
    email: z.string().email(),
    subject: name,
    amount: z.number().int().nonnegative(),
    pdf: flag,
    groupPdf: flag,
    excel: flag,
    status: z.enum(["Sending", "Sent", "Failed"]),
    messageId: note,
    reason: note,
    token: id,
    sentAt: z.string().optional(),
  }),
  { token: 1 },
);
const options = z.object({
  groupPdf: flag,
  request: flag,
  subject: z
    .string()
    .max(150)
    .regex(/^[^\r\n]*$/)
    .default(""),
  message: note,
  excel: flag,
  pdf: z.boolean().default(true),
  token: id.optional(),
  digest: z.string().optional(),
  confirm: flag,
});
function smtpFailure(error: unknown) {
  const { code, responseCode } = (error ?? {}) as {
    code?: string;
    responseCode?: number;
  };
  if (code === "EAUTH" || responseCode === 535)
    return "SMTP login rejected. Check SMTP_USER and SMTP_PASS in server/.env, then restart the backend. For Gmail use the full email address and an app password.";
  if (code === "EENVELOPE")
    return "SMTP rejected a sender or recipient address. Check the sender and participant email.";
  if (code === "ETLS")
    return "SMTP TLS failed. Check the server host, port and security settings.";
  if (code === "EDNS" || code === "ECONNECTION")
    return "Cannot connect to SMTP. Check the host, port and network connection.";
  return "SMTP delivery could not be confirmed. Check your sent mail before retrying.";
}
async function smtp() {
  const e = process.env;
  ensure(
    e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS && e.SMTP_FROM_EMAIL,
    "SMTP is disabled. Configure the server first.",
    503,
  );
  const { default: nodemailer } = await import("nodemailer");
  return nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: Number(e.SMTP_PORT || 587),
    secure: e.SMTP_SECURE === "true",
    requireTLS: e.SMTP_SECURE !== "true",
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
  });
}
const limit = rateLimit({ windowMs: 60000, limit: 30 });
const previewLimit = rateLimit({ windowMs: 60000, limit: 90 });
settings.post("/email/test", limit, async (_, r) => {
  const transport = await smtp();
  try {
    await transport.verify();
  } catch (error) {
    ensure(false, smtpFailure(error), 502);
  }
  r.json({ ok: true });
});
export const mail = Router();
mail.get("/groups/:groupId/email-history", async (req, r) => {
  r.json(await list("logs", { groupId: id.parse(req.params.groupId) }));
});
mail.post(
  "/groups/:groupId/members/:member/email/:action",
  (req, res, next) =>
    req.params.action === "preview"
      ? previewLimit(req, res, next)
      : limit(req, res, next),
  async (req, r) => {
    const o = options.parse(req.body),
      groupId = id.parse(req.params.groupId),
      participant = id.parse(req.params.member),
      d = await statementLedger(groupId);
    const m = d.members.find((x) => x._id === participant),
      b = d.balances.find((x) => x.id === participant);
    ensure(m?.email && b, "Set a participant email first");
    ensure(
      !o.groupPdf || (!o.request && !o.excel && o.pdf),
      "Choose the group PDF separately from personal attachments.",
    );
    const payment = await statementPayment(d, participant, o.request);
    const amount = payment?.amount ?? 0;
    const subject =
      o.subject ||
      (
        (o.groupPdf
          ? "Group report — " + d.group.name
          : o.request
            ? "Payment Request — " + d.group.name + " — " + rupees(amount)
            : "Statement — " + d.group.name) + " | paisa-paisa"
      )
        .replace(/[\r\n]/g, " ")
        .slice(0, 150);
    const who = (id: string) => d.members.find((x) => x._id === id)!.name;
    const lines = d.suggestions
      .filter((x) => [x.sender, x.receiver].includes(participant))
      .map(
        (x) =>
          who(x.sender) + " pays " + who(x.receiver) + " " + rupees(x.amount),
      );
    const text = [
      "Hi " + m.name + ",",
      d.group.name,
      ...(o.groupPdf
        ? [
            "The attached group PDF lists all expenses, contributions, shares, recorded payments and suggested payments for everyone.",
            "Total group expenses   " + rupees(d.total),
            "",
          ]
        : []),
      "Your share   " + rupees(b.share),
      "You paid   " + rupees(b.paid),
      b.net === 0
        ? "You are settled."
        : (b.net > 0 ? "You receive   " : "You owe   ") +
          rupees(Math.abs(b.net)),
      "",
      ...lines,
      payment
        ? "\nScan the QR to pay " +
          payment.name +
          " " +
          rupees(amount) +
          "\nUPI ID   " +
          payment.upi +
          "\n" +
          payment.instructions
        : "",
      o.message,
      "Thank you, paisa-paisa",
    ].join("\n");
    const digest = createHash("sha256")
      .update(
        JSON.stringify([
          groupId,
          participant,
          o.groupPdf,
          o.request,
          m.email,
          m.name,
          who(d.group.me),
          b,
          lines,
          amount,
          payment,
          d.group.updatedAt,
        ]),
      )
      .digest("hex");
    if (req.params.action === "preview") {
      r.json({
        groupPdf: o.groupPdf,
        subject,
        text,
        amount,
        payment,
        email: m.email,
        digest,
        token: uuid(),
      });
      return;
    }
    ensure(
      req.params.action === "send" &&
        o.confirm &&
        o.token &&
        o.digest === digest,
      "Preview again before sending",
    );
    const transport = await smtp();
    const attachments = [];
    if (payment)
      attachments.push({
        filename:
          "qr." + (payment.image.startsWith("data:image/png") ? "png" : "jpg"),
        content: Buffer.from(payment.image.split(",")[1], "base64"),
        cid: "payment@paisa",
      });
    if (o.groupPdf)
      attachments.push({
        filename: "group-report.pdf",
        content: await report(d, "pdf"),
      });
    else if (o.request || o.pdf)
      attachments.push({
        filename: "statement.pdf",
        content: await report(d, "pdf", participant, payment ?? null),
      });
    if (o.excel)
      attachments.push({
        filename: "statement.xlsx",
        content: await report(d, "excel", participant),
      });
    const latest = await statementLedger(groupId);
    ensure(
      +latest.group.updatedAt === +d.group.updatedAt &&
        latest.members.find((x) => x._id === d.group.me)?.name ===
          who(d.group.me) &&
        JSON.stringify(
          await statementPayment(latest, participant, o.request),
        ) === JSON.stringify(payment),
      "Details changed. Preview again.",
    );
    const log = await models.logs.create({
      groupId,
      participant,
      email: m.email,
      subject,
      amount: o.request ? amount : 0,
      pdf: o.request || o.pdf,
      groupPdf: o.groupPdf,
      excel: o.excel,
      status: "Sending",
      token: o.token,
    });
    const html =
      "<p>" +
      text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\n", "<br>") +
      "</p>" +
      (payment
        ? '<img width="260" style="max-width:100%;height:auto" alt="UPI QR" src="cid:payment@paisa">'
        : "");
    try {
      const result = await transport.sendMail({
        from: {
          name: process.env.SMTP_FROM_NAME || "paisa-paisa",
          address: process.env.SMTP_FROM_EMAIL!,
        },
        to: m.email,
        subject,
        text,
        html,
        attachments,
      });
      log.status = "Sent";
      log.sentAt = new Date().toISOString();
      log.messageId = result.messageId;
    } catch (error) {
      log.status = "Failed";
      log.reason = smtpFailure(error);
      await log.save();
      ensure(false, log.reason, 502);
    }
    await log.save();
    r.json({ ok: true });
  },
);
