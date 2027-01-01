import { statementPayment, type Payment } from "./payment.js";
import { Router } from "express";
import { ensure, list, total, today, id, type Row } from "../../db.js";
import { ledger } from "../split/service.js";
type Ledger = Awaited<ReturnType<typeof ledger>>;
// Resolve the private shortcut only on the fresh ledger used for sharing.
export async function statementLedger(groupId: string) {
  const d = await ledger(groupId);
  const owner = d.members.find((x) => x._id === d.group.me);
  if (owner && /^me$/i.test(owner.name.trim())) {
    const display = (await list("profile"))[0]?.name?.trim();
    owner.name =
      display && !/^me$/i.test(display) ? display : "Group organizer";
    const balance = d.balances.find((b) => b.id === owner._id);
    if (balance) balance.name = owner.name;
  }
  return d;
}
export const rupees = (n: number) => "INR " + (n / 100).toFixed(2);
export function tables(d: Ledger, member?: string) {
  const name = (id: string) => d.members.find((m) => m._id === id)!.name;
  if (member)
    ensure(
      d.members.some((x) => x._id === member),
      "Unknown participant",
    );
  const involved = (s: Row) =>
    !member || [s.sender, s.receiver].includes(member);
  const expenses = d.expenses
    .filter(
      (x) => !member || [...x.payers, ...x.splits].some((p) => p.id === member),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const suggestions = d.suggestions.filter(involved);
  const results: { title: string; headers: string[]; rows: any[][] }[] = [];
  const add = (title: string, headers: string, rows: any[][]) =>
    results.push({ title, headers: headers.split("|"), rows });
  const date = (v: string) => new Date(v + "T00:00:00Z");
  add(
    "Summary",
    "Group|Generated|Spent INR|Participants|Outstanding INR|Status|Period|Description",
    [
      [
        d.group.name,
        date(today()),
        d.total,
        d.members.length,
        total(suggestions),
        suggestions.length ? "Pending" : "Settled",
        [expenses[0]?.date, expenses.at(-1)?.date].join(" – "),
        d.group.description,
      ],
    ],
  );
  const detail = (parts: Row[]) =>
    parts.map((p) => name(p.id) + " " + rupees(p.amount)).join(", ");
  add(
    "Expenses",
    "ID|Date|Title|Category|Total INR|Method|Payers|Beneficiaries|Notes",
    expenses.map((e) => [
      e._id,
      date(e.date),
      e.title,
      e.category,
      e.amount,
      e.method,
      detail(e.payers),
      detail(e.splits),
      e.notes,
    ]),
  );
  for (const key of ["payers", "splits"])
    add(
      key === "payers" ? "Payer Contributions" : "Individual Shares",
      "ID|Title|Participant|Amount INR",
      expenses.flatMap((e) =>
        e[key].map((p: Row) => [e._id, e.title, name(p.id), p.amount]),
      ),
    );
  add(
    "Member Balances",
    "Participant|Paid INR|Share INR|Sent INR|Received INR|Net INR",
    d.balances
      .filter((b) => !member || b.id === member)
      .map((b) => [b.name, b.paid, b.share, b.sent, b.received, b.net]),
  );
  add(
    "Settlement Instructions",
    "From|To|Amount INR|Status",
    suggestions.map((s) => [
      name(s.sender),
      name(s.receiver),
      s.amount,
      "Pending",
    ]),
  );
  add(
    "Settlement History",
    "Date|From|To|Amount INR|Method|Reference|Notes",
    d.settlements
      .filter(involved)
      .map((s) => [
        date(s.date),
        name(s.sender),
        name(s.receiver),
        s.amount,
        s.method,
        s.reference,
        s.notes,
      ]),
  );
  return results;
}
export async function report(
  d: Ledger,
  format: string,
  member?: string,
  payment?: Payment | null,
) {
  if (format === "excel") {
    const { default: ExcelJS } = await import("exceljs");
    const sections = tables(d, member);
    const book = new ExcelJS.Workbook();
    for (const { title, headers, rows } of sections) {
      const sheet = book.addWorksheet(title, {
        views: [{ state: "frozen", ySplit: 1 }],
      });
      sheet.columns = headers.map((header) => ({
        header,
        width: header === "ID" ? 40 : 24,
        style: {
          alignment: { wrapText: true },
          numFmt: header.endsWith("INR")
            ? '"INR" #,##0.00'
            : ["Date", "Generated"].includes(header)
              ? "dd mmm yyyy"
              : "General",
        },
      }));
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };
      sheet.getRow(1).eachCell((c) => {
        c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF047857" },
        };
      });
      for (const row of rows)
        sheet.addRow(
          row.map((x, i) =>
            headers[i].endsWith("INR")
              ? x / 100
              : typeof x === "string" && /^[=+@\s-]/.test(x)
                ? "'" + x
                : x,
          ),
        );
    }
    return Buffer.from(await book.xlsx.writeBuffer());
  }
  ensure(format === "pdf", "Unsupported format");
  const { summaryPdf } = await import("./summary.js");
  return summaryPdf(
    d,
    member,
    payment === undefined && member
      ? await statementPayment(d, member)
      : payment,
  );
}
export const reports = Router();
reports.get(
  [
    "/groups/:groupId/reports/:format",
    "/groups/:groupId/members/:member/reports/:format",
  ],
  async (req, r) => {
    const format = String(req.params.format);
    const file = await report(
      await statementLedger(id.parse(req.params.groupId)),
      format,
      req.params.member ? id.parse(req.params.member) : undefined,
    );
    r.attachment(
      (req.params.member ? "statement." : "group-report.") +
        (format === "pdf" ? "pdf" : "xlsx"),
    ).send(file);
  },
);
