import PDFDocument from "pdfkit";
import { today, ensure, type Row } from "../../db.js";
import type { ledger } from "../split/service.js";
import type { Payment } from "./payment.js";
type Ledger = Awaited<ReturnType<typeof ledger>>;
const ink = "#172e2a",
  green = "#057451",
  red = "#ba3441",
  muted = "#546663",
  amber = "#d88b1b",
  cream = "#fff6e6";
const currency = (value: number) =>
  (value / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const signed = (n: number) =>
  n === 0 ? "0.00" : (n > 0 ? "+" : "-") + currency(Math.abs(n));
const date = (s: string) => s.split("-").reverse().join("/");
const created = (x: Row) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
  }).format(new Date(x.createdAt));
export function summaryPdf(
  d: Ledger,
  member?: string,
  payment?: Payment | null,
) {
  const names = new Map(d.members.map((x) => [x._id, x.name]));
  const name = (id: string): string => names.get(id);
  if (member) ensure(names.has(member), "Unknown participant");
  const involved = (s: Row) =>
    !member || [s.sender, s.receiver].includes(member);
  const expenses = d.expenses
    .filter(
      (e) => !member || [...e.splits, ...e.payers].some((p) => p.id === member),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const history = d.settlements
    .filter(involved)
    .sort((a, b) => a.date.localeCompare(b.date));
  const suggestions = d.suggestions.filter(involved);
  const balances = d.balances.filter((b) => !member || b.id === member);
  const participants = new Set([
    member,
    ...expenses.flatMap((e) => [...e.splits, ...e.payers].map((p) => p.id)),
    ...history.flatMap((s) => [s.sender, s.receiver]),
  ]);
  const columns = d.members
    .filter((m) => !member || participants.has(m._id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const memberWidth = 88,
    fixed = [140, 84, 104, 68, 68],
    limit = 16;
  const width = Math.max(
    846,
    64 +
      fixed.reduce((n, x) => n + x, 0) +
      memberWidth * Math.min(columns.length, limit),
  );
  const height = Math.round(width * 0.707),
    margin = 32,
    bottom = height - 36;
  const pdf = new PDFDocument({
    size: [width, height],
    margin: 0,
    autoFirstPage: false,
    info: { Title: d.group.name + " - Expense summary" },
  });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (c) => chunks.push(c));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  let page = 0,
    y = 0;
  function text(
    value: string,
    x: number,
    top: number,
    size = 10,
    color = ink,
    bold = false,
    w = width - 2 * margin,
    align: "left" | "right" = "left",
  ) {
    pdf
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(size)
      .fillColor(color)
      .text(value, x, top, {
        width: w,
        align,
        lineBreak: false,
        height: size * 1.25,
        ellipsis: true,
      });
  }
  function next() {
    pdf.addPage();
    page++;
    const stamp = new Date(today()).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    text(d.group.name + " — " + stamp, margin, 24, 17, ink, true, width - 190);
    text(
      "paisa-paisa   /   " + page,
      width - 170,
      28,
      10,
      green,
      true,
      138,
      "right",
    );
    text(
      (member ? "Statement for " + name(member) + "     |     " : "") +
        "Group expenses   INR " +
        currency(d.total) +
        "     |     " +
        d.members.length +
        " members     |     " +
        (expenses.length
          ? date(expenses[0].date) + " – " + date(expenses.at(-1)!.date)
          : "No expenses"),
      margin,
      49,
      10,
      muted,
    );
    text(
      "INR     /     + paid or sent     /     - share or received     /     Balance after recorded payments",
      margin,
      height - 22,
      9,
      muted,
    );
    y = 76;
  }
  // Wrap long names and notes before deciding whether a row fits on this page.
  function wrap(value: string, w: number, bold: boolean) {
    pdf.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9);
    const lines: string[] = [];
    for (const paragraph of value.split("\n")) {
      let line = "",
        size = 0;
      for (const ch of paragraph) {
        const step = pdf.widthOfString(ch);
        if (size + step > w - 11) {
          lines.push(line);
          line = "";
          size = 0;
        }
        line += ch;
        size += step;
      }
      lines.push(line);
    }
    return lines;
  }
  type Grid = {
    title: string;
    labels: string[];
    widths: number[];
    rows: string[][];
    numbers: number[];
    matrix?: boolean;
    left?: number;
  };
  function grid({
    title,
    labels,
    widths,
    rows,
    numbers,
    matrix,
    left = margin,
  }: Grid) {
    const w = widths.reduce((n, x) => n + x, 0);
    const cells = (values: string[], bold = false) =>
      values.map((v, i) => wrap(v, widths[i], bold));
    const headers = cells(labels, true);
    const count = (lines: string[][]) =>
      Math.max(...lines.map((x) => x.length));
    function paint(lines: string[][], bold: boolean, shade: string) {
      const h = 10 + 11 * count(lines);
      pdf.rect(left, y, w, h).fill(shade);
      let x = left;
      lines.forEach((cell, i) => {
        const numeric = numbers.includes(i);
        cell.forEach((line, j) => {
          const tint =
            !bold && numeric
              ? line.startsWith("+")
                ? green
                : line.startsWith("-")
                  ? red
                  : ink
              : ink;
          text(
            line,
            x + 5,
            y + 6 + 11 * j,
            9,
            tint,
            bold,
            widths[i] - 10,
            numeric ? "right" : "left",
          );
        });
        x += widths[i];
      });
      y += h;
      pdf.rect(left, y, w, bold ? 1 : 0.4).fill(bold ? amber : "#ced8d4");
    }
    function heading() {
      if (y + 72 + count(headers) * 11 > bottom) next();
      text(title, left, y, 12, green, true, w);
      y += 19;
      paint(headers, true, cream);
    }
    heading();
    rows.forEach((row, index) => {
      const bold = !!matrix && index === rows.length - 1;
      const lines = cells(row, bold);
      const size = count(lines);
      if (y + size * 11 + 10 > bottom && size * 11 < bottom - 180) {
        next();
        heading();
      }
      let offset = 0;
      while (offset < size) {
        if (y + 21 > bottom) {
          next();
          heading();
        }
        const part = Math.min(
          size - offset,
          Math.floor((bottom - y - 10) / 11),
        );
        paint(
          lines.map((l) => l.slice(offset, offset + part)),
          bold,
          bold ? cream : index % 2 ? "#f5f8f7" : "white",
        );
        offset += part;
      }
    });
    y += 20;
  }
  next();
  if (d.group.description) {
    for (const line of wrap(d.group.description, width - 64, false)) {
      if (y + 15 > bottom) next();
      text(line, margin, y, 9, muted);
      y += 11;
    }
    y += 9;
  }
  for (let start = 0; start < columns.length; start += limit) {
    if (start) next();
    const people = columns.slice(start, start + limit);
    const rows = expenses.map((e) => [
      [e.title, [e.category, e.method].filter(Boolean).join(" · "), e.notes]
        .filter(Boolean)
        .join("\n"),
      currency(e.amount),
      e.payers.map((p: Row) => name(p.id)).join("\n"),
      date(e.date),
      created(e),
      ...people.map((m) => {
        const paid = e.payers.find((p: Row) => p.id === m._id),
          share = e.splits.find((p: Row) => p.id === m._id);
        return [
          paid ? "+" + currency(paid.amount) : "",
          share ? "-" + currency(share.amount) : "",
        ]
          .filter(Boolean)
          .join("\n");
      }),
    ]);
    for (const s of history)
      rows.push([
        ["Payment to " + name(s.receiver), s.method, s.reference, s.notes]
          .filter(Boolean)
          .join("\n"),
        currency(s.amount),
        name(s.sender),
        date(s.date),
        created(s),
        ...people.map((m) =>
          m._id === s.sender
            ? signed(s.amount)
            : m._id === s.receiver
              ? signed(-s.amount)
              : "",
        ),
      ]);
    rows.push([
      member ? "Balance" : "Total paid\nTotal share",
      "",
      "",
      "",
      "",
      ...people.map((m) => {
        const b = balances.find((x) => x.id === m._id);
        if (!b) return "";
        return member
          ? signed(b.net)
          : [signed(b.paid), signed(-b.share)].join("\n");
      }),
    ]);
    const available = width - 64 - fixed.reduce((a, b) => a + b, 0);
    grid({
      title:
        "Expense summary" +
        (columns.length > limit
          ? "   /   Members " + (start + 1) + "–" + (start + people.length)
          : ""),
      labels: [
        "Title",
        "Amount",
        "Paid by",
        "Date",
        "Created on",
        ...people.map((m) => m.name),
      ],
      widths: [...fixed, ...people.map(() => available / people.length)],
      rows,
      numbers: [1, ...people.map((_, i) => 5 + i)],
      matrix: true,
    });
  }
  const startY = y,
    startPage = page;
  if (!suggestions.length) {
    if (y + 45 > bottom) next();
    text("Fully settled", margin, y, 12, green, true);
    y += 36;
  } else
    grid({
      title: "Suggested payments",
      labels: ["From", "To", "Amount"],
      widths: [117, 117, 96],
      numbers: [2],
      rows: suggestions.map((s) => [
        name(s.sender),
        name(s.receiver),
        currency(s.amount),
      ]),
    });
  const endY = y;
  const side =
    width >= 930 &&
    page === startPage &&
    startY + 75 + balances.length * 21 < bottom &&
    balances.every((b) => b.name.length < 15);
  if (side) y = startY;
  grid({
    title: member ? "Your balance" : "Member balances",
    labels: ["Member", "Paid", "Share", "Sent", "Received", "Balance"],
    widths: [108, 82, 82, 82, 82, 88],
    numbers: [1, 2, 3, 4, 5],
    left: side ? margin + 354 : margin,
    rows: balances.map((b) => [
      b.name,
      ...[b.paid, b.share, b.sent, b.received].map(currency),
      signed(b.net),
    ]),
  });
  if (side && page === startPage) y = Math.max(y, endY);
  if (
    payment &&
    member &&
    suggestions.some(
      (s) =>
        s.sender === member &&
        s.receiver === d.group.me &&
        s.amount === payment.amount,
    )
  ) {
    if (y + 155 > bottom) next();
    pdf.image(Buffer.from(payment.image.split(",")[1], "base64"), margin, y, {
      fit: [146, 146],
    });
    text(
      "Pay " + payment.name + "   /   INR " + currency(payment.amount),
      margin + 165,
      y + 36,
      14,
      green,
      true,
      width - 245,
    );
    text(
      "UPI ID   " + payment.upi,
      margin + 165,
      y + 62,
      11,
      ink,
      true,
      width - 245,
    );
    text(
      "Check the payee and amount before confirming.",
      margin + 165,
      y + 84,
      10,
      muted,
    );
  }
  pdf.end();
  return result;
}
