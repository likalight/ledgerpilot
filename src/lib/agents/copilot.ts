// Copilot Agent — answers finance questions from database records only.
// All numbers come from deterministic queries; when an AI key is present the
// model may only rephrase the prepared facts (it never computes figures).

import type { Business } from "@prisma/client";
import { db } from "../db";
import { aiComplete } from "../ai/provider";
import { fmtMoney, fmtDate, daysOverdue, round2 } from "../money";

export type Citation = { type: string; id: string; label: string };
export type CopilotAnswer = {
  answer: string;
  citations: Citation[];
  suggestedActions: { label: string; href: string }[];
};

const COPILOT_SYSTEM = `You are LedgerPilot, an AI finance copilot for Singapore SMEs.
You will be given pre-computed facts from the business's database. Rephrase them
into a short, plain-English answer. Do not invent or recompute any numbers —
every figure in your answer must appear verbatim in the facts. Do not provide
formal tax advice; for uncertain GST matters recommend accountant review.
Answer in plain prose, no markdown headers.`;

function monthRange(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
}

export async function answerQuestion(business: Business, question: string): Promise<CopilotAnswer> {
  const q = question.toLowerCase();
  let result: CopilotAnswer;

  if (/(owes?|owed|owing).*(me|money|us)|outstanding|unpaid invoice|who owes/.test(q)) {
    result = await whoOwes(business);
  } else if (/overdue/.test(q) && /invoice/.test(q)) {
    result = await overdueInvoices(business);
  } else if (/spend|spent|expense/.test(q) && /biggest|largest|top/.test(q)) {
    result = await biggestExpenses(business);
  } else if (/spend|spent|expenses?/.test(q)) {
    result = await spendThisMonth(business);
  } else if (/gst/.test(q)) {
    result = await gstReserve(business);
  } else if (/afford|pay myself|salary/.test(q)) {
    result = await affordability(business, q);
  } else if (/receipt/.test(q) && /missing/.test(q)) {
    result = await missingReceipts(business);
  } else if (/remind/.test(q)) {
    result = await remindersIntent(business);
  } else if (/summar|month.*(review|close)|how.*doing/.test(q)) {
    result = await summariseMonth(business);
  } else if (/review|attention|needs/.test(q)) {
    result = await needsReview(business);
  } else {
    result = {
      answer:
        "I can answer questions from your approved records, such as: who owes me money, which invoices are overdue, what did I spend this month, my biggest expenses, how much GST to set aside, missing receipts, or a summary of this month. Try one of those.",
      citations: [],
      suggestedActions: [{ label: "View dashboard", href: "/dashboard" }],
    };
    return result;
  }

  // Optional AI polish — facts stay deterministic, model only rephrases.
  const polished = await aiComplete(
    COPILOT_SYSTEM,
    `Question: ${question}\n\nFacts (already computed from the database):\n${result.answer}`,
    500
  );
  if (polished) result.answer = polished.trim();
  return result;
}

async function whoOwes(b: Business): Promise<CopilotAnswer> {
  const open = await db.invoice.findMany({
    where: { businessId: b.id, status: { in: ["sent", "viewed", "overdue"] } },
    orderBy: { dueDate: "asc" },
  });
  if (!open.length) {
    return { answer: "Nobody owes you money right now — there are no unpaid invoices on record.", citations: [], suggestedActions: [{ label: "View invoices", href: "/invoices" }] };
  }
  const total = round2(open.reduce((s, i) => s + i.totalAmount, 0));
  const lines = open.map((i) => {
    const od = daysOverdue(i.dueDate);
    return `• ${i.customerName} owes ${fmtMoney(i.totalAmount)} (invoice ${i.invoiceNumber ?? i.id}${od ? `, ${od} days overdue` : `, due ${fmtDate(i.dueDate)}`})`;
  });
  return {
    answer: `You are owed ${fmtMoney(total)} across ${open.length} unpaid invoice${open.length > 1 ? "s" : ""}:\n${lines.join("\n")}`,
    citations: open.map((i) => ({ type: "invoice", id: i.id, label: `Invoice ${i.invoiceNumber ?? i.id} — ${i.customerName}` })),
    suggestedActions: [
      { label: "Draft reminders for overdue invoices", href: "/invoices?filter=overdue" },
      { label: "View all invoices", href: "/invoices" },
    ],
  };
}

async function overdueInvoices(b: Business): Promise<CopilotAnswer> {
  const now = new Date();
  const overdue = await db.invoice.findMany({
    where: { businessId: b.id, status: { in: ["sent", "viewed", "overdue"] }, dueDate: { lt: now } },
    orderBy: { dueDate: "asc" },
  });
  if (!overdue.length) {
    return { answer: "No invoices are overdue. Nice.", citations: [], suggestedActions: [{ label: "View invoices", href: "/invoices" }] };
  }
  const total = round2(overdue.reduce((s, i) => s + i.totalAmount, 0));
  const lines = overdue.map((i) => `• Invoice ${i.invoiceNumber ?? i.id} to ${i.customerName}: ${fmtMoney(i.totalAmount)}, ${daysOverdue(i.dueDate)} days overdue`);
  return {
    answer: `${overdue.length} invoice${overdue.length > 1 ? "s are" : " is"} overdue, totalling ${fmtMoney(total)}:\n${lines.join("\n")}\nI can draft payment reminders for these — you review and send them yourself.`,
    citations: overdue.map((i) => ({ type: "invoice", id: i.id, label: `Invoice ${i.invoiceNumber ?? i.id} — ${i.customerName}` })),
    suggestedActions: [{ label: "Draft reminders", href: "/invoices?filter=overdue" }],
  };
}

async function spendThisMonth(b: Business): Promise<CopilotAnswer> {
  const { start, end } = monthRange();
  const bills = await db.bill.findMany({ where: { businessId: b.id, issueDate: { gte: start, lt: end } } });
  const total = round2(bills.reduce((s, x) => s + x.totalAmount, 0));
  if (!bills.length) {
    return { answer: "No bills or expenses are recorded for this month yet. Upload supplier bills or receipts and I'll track them.", citations: [], suggestedActions: [{ label: "Upload documents", href: "/documents" }] };
  }
  return {
    answer: `You've recorded ${fmtMoney(total)} of expenses this month across ${bills.length} bill${bills.length > 1 ? "s" : ""}.`,
    citations: bills.map((x) => ({ type: "bill", id: x.id, label: `Bill ${x.billNumber ?? x.id} — ${x.supplierName}` })),
    suggestedActions: [{ label: "View bills", href: "/bills" }],
  };
}

async function biggestExpenses(b: Business): Promise<CopilotAnswer> {
  const { start, end } = monthRange();
  const bills = await db.bill.findMany({ where: { businessId: b.id, issueDate: { gte: start, lt: end } } });
  if (!bills.length) return spendThisMonth(b);
  const byCat = new Map<string, number>();
  for (const x of bills) byCat.set(x.category ?? "Uncategorised", round2((byCat.get(x.category ?? "Uncategorised") ?? 0) + x.totalAmount));
  const top = [...byCat.entries()].sort((a, z) => z[1] - a[1]).slice(0, 5);
  return {
    answer: `Your biggest expense categories this month:\n${top.map(([c, v]) => `• ${c}: ${fmtMoney(v)}`).join("\n")}`,
    citations: bills.map((x) => ({ type: "bill", id: x.id, label: `Bill ${x.billNumber ?? x.id} — ${x.supplierName}` })),
    suggestedActions: [{ label: "View bills", href: "/bills" }],
  };
}

async function gstReserve(b: Business): Promise<CopilotAnswer> {
  if (!b.gstRegistered) {
    return {
      answer: "Your business profile says you are not GST registered, so you don't need to set aside GST. If you've recently crossed the S$1M revenue threshold or registered voluntarily, update your business profile and ask your accountant to confirm your obligations.",
      citations: [],
      suggestedActions: [{ label: "Business settings", href: "/settings/business" }],
    };
  }
  const now = new Date();
  const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  const [inv, bills] = await Promise.all([
    db.invoice.findMany({ where: { businessId: b.id, status: { not: "cancelled" }, issueDate: { gte: qStart } } }),
    db.bill.findMany({ where: { businessId: b.id, issueDate: { gte: qStart } } }),
  ]);
  const output = round2(inv.reduce((s, x) => s + x.gstAmount, 0));
  const input = round2(bills.reduce((s, x) => s + x.gstAmount, 0));
  const net = round2(output - input);
  return {
    answer: `Estimated GST position this quarter (from approved records since ${fmtDate(qStart)}):\n• Output GST collected on invoices: ${fmtMoney(output)}\n• Input GST paid on bills: ${fmtMoney(input)}\n• Estimated net GST to set aside: ${fmtMoney(Math.max(0, net))}\nThis is an estimate for cash planning, not a GST return. Have your accountant confirm before filing.`,
    citations: [
      ...inv.map((x) => ({ type: "invoice", id: x.id, label: `Invoice ${x.invoiceNumber ?? x.id}` })),
      ...bills.map((x) => ({ type: "bill", id: x.id, label: `Bill ${x.billNumber ?? x.id}` })),
    ],
    suggestedActions: [{ label: "GST readiness check", href: "/readiness" }],
  };
}

async function affordability(b: Business, q: string): Promise<CopilotAnswer> {
  const askedMatch = q.match(/(?:s?\$|sgd)\s?([\d,]+(?:\.\d{2})?)/i);
  const asked = askedMatch ? parseFloat(askedMatch[1].replace(/,/g, "")) : null;
  const cash = b.manualCashBalance ?? 0;
  const [recv, pay] = await Promise.all([
    db.invoice.aggregate({ where: { businessId: b.id, status: { in: ["sent", "viewed", "overdue"] } }, _sum: { totalAmount: true } }),
    db.bill.aggregate({ where: { businessId: b.id, paymentStatus: "unpaid" }, _sum: { totalAmount: true } }),
  ]);
  const receivables = round2(recv._sum.totalAmount ?? 0);
  const payables = round2(pay._sum.totalAmount ?? 0);
  const projected = round2(cash + receivables - payables);
  const verdict =
    asked == null
      ? `Projected cash after collections and payments is ${fmtMoney(projected)}.`
      : asked <= cash - payables
        ? `Yes — paying yourself ${fmtMoney(asked)} still leaves ${fmtMoney(round2(cash - payables - asked))} after covering unpaid bills, before collecting receivables.`
        : asked <= projected
          ? `Probably — ${fmtMoney(asked)} works only if your ${fmtMoney(receivables)} of receivables actually come in. Current cash minus unpaid bills is ${fmtMoney(round2(cash - payables))}.`
          : `Not comfortably — projected cash after receivables and payables is ${fmtMoney(projected)}, below the ${fmtMoney(asked)} you asked about.`;
  return {
    answer: `Cash on hand (manual balance): ${fmtMoney(cash)}\nExpected receivables: ${fmtMoney(receivables)}\nUpcoming payables: ${fmtMoney(payables)}\n${verdict}`,
    citations: [{ type: "business", id: b.id, label: "Business profile cash balance" }],
    suggestedActions: [{ label: "View cash flow", href: "/cash-flow" }],
  };
}

async function missingReceipts(b: Business): Promise<CopilotAnswer> {
  const bills = await db.bill.findMany({ where: { businessId: b.id, documentId: null } });
  if (!bills.length) {
    return { answer: "All recorded bills have a source document attached. No receipts are missing.", citations: [], suggestedActions: [{ label: "View bills", href: "/bills" }] };
  }
  return {
    answer: `${bills.length} bill${bills.length > 1 ? "s have" : " has"} no source receipt attached:\n${bills.map((x) => `• ${x.supplierName} — ${fmtMoney(x.totalAmount)} (${x.billNumber ?? x.id})`).join("\n")}\nUpload the receipts so your records stay audit-ready.`,
    citations: bills.map((x) => ({ type: "bill", id: x.id, label: `Bill ${x.billNumber ?? x.id} — ${x.supplierName}` })),
    suggestedActions: [{ label: "Upload documents", href: "/documents" }],
  };
}

async function remindersIntent(b: Business): Promise<CopilotAnswer> {
  const overdue = await db.invoice.findMany({
    where: { businessId: b.id, status: { in: ["sent", "viewed", "overdue"] }, dueDate: { lt: new Date() } },
  });
  if (!overdue.length) {
    return { answer: "There are no overdue invoices to chase right now.", citations: [], suggestedActions: [{ label: "View invoices", href: "/invoices" }] };
  }
  return {
    answer: `I found ${overdue.length} overdue invoice${overdue.length > 1 ? "s" : ""}: ${overdue.map((i) => `${i.invoiceNumber ?? i.id} (${i.customerName}, ${fmtMoney(i.totalAmount)})`).join(", ")}. Open the invoices page and press "Draft reminder" on each — I'll prepare the text and you review before sending. Nothing is ever sent automatically.`,
    citations: overdue.map((i) => ({ type: "invoice", id: i.id, label: `Invoice ${i.invoiceNumber ?? i.id} — ${i.customerName}` })),
    suggestedActions: [{ label: "Draft reminders", href: "/invoices?filter=overdue" }],
  };
}

async function summariseMonth(b: Business): Promise<CopilotAnswer> {
  const { start, end } = monthRange();
  const [inv, bills, docs] = await Promise.all([
    db.invoice.findMany({ where: { businessId: b.id, issueDate: { gte: start, lt: end }, status: { not: "cancelled" } } }),
    db.bill.findMany({ where: { businessId: b.id, issueDate: { gte: start, lt: end } } }),
    db.document.count({ where: { businessId: b.id, status: { in: ["extracted", "needs_review"] } } }),
  ]);
  const revenue = round2(inv.reduce((s, x) => s + x.totalAmount, 0));
  const expenses = round2(bills.reduce((s, x) => s + x.totalAmount, 0));
  const unpaid = inv.filter((i) => i.status !== "paid");
  return {
    answer: `This month so far:\n• Invoiced revenue: ${fmtMoney(revenue)} across ${inv.length} invoice${inv.length === 1 ? "" : "s"}\n• Expenses recorded: ${fmtMoney(expenses)} across ${bills.length} bill${bills.length === 1 ? "" : "s"}\n• Net movement (invoiced − expensed): ${fmtMoney(round2(revenue - expenses))}\n• Unpaid invoices issued this month: ${unpaid.length}\n• Documents waiting for your review: ${docs}`,
    citations: [
      ...inv.map((x) => ({ type: "invoice", id: x.id, label: `Invoice ${x.invoiceNumber ?? x.id}` })),
      ...bills.map((x) => ({ type: "bill", id: x.id, label: `Bill ${x.billNumber ?? x.id}` })),
    ],
    suggestedActions: [{ label: "View dashboard", href: "/dashboard" }],
  };
}

async function needsReview(b: Business): Promise<CopilotAnswer> {
  const [docs, recs] = await Promise.all([
    db.document.findMany({ where: { businessId: b.id, status: { in: ["extracted", "needs_review"] } } }),
    db.reconciliation.count({ where: { businessId: b.id, status: "suggested" } }),
  ]);
  if (!docs.length && !recs) {
    return { answer: "Nothing is waiting for review. All documents are processed and no reconciliation suggestions are pending.", citations: [], suggestedActions: [{ label: "Upload documents", href: "/documents" }] };
  }
  return {
    answer: `Waiting on you:\n• ${docs.length} document${docs.length === 1 ? "" : "s"} extracted and awaiting approval${docs.length ? `: ${docs.map((d) => d.fileName).join(", ")}` : ""}\n• ${recs} bank reconciliation suggestion${recs === 1 ? "" : "s"} to approve or reject`,
    citations: docs.map((d) => ({ type: "document", id: d.id, label: d.fileName })),
    suggestedActions: [
      { label: "Review documents", href: "/documents" },
      { label: "Review matches", href: "/bank-transactions" },
    ],
  };
}
