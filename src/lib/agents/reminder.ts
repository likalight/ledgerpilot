// Reminder Agent — drafts payment reminders. AI when available, template mock
// otherwise. Never sends anything (MVP rule: drafts only, user marks as sent).

import type { Invoice } from "@prisma/client";
import { aiComplete, parseJsonBlock } from "../ai/provider";
import { fmtMoney, fmtDate, daysOverdue } from "../money";

export type Tone = "polite" | "firm" | "final";

export async function draftReminder(invoice: Invoice, tone: Tone, businessName: string) {
  const overdue = daysOverdue(invoice.dueDate);
  const system = `Draft a payment reminder for an overdue invoice.

Tone: ${tone}
Rules:
1. Keep it professional and concise.
2. Do not threaten.
3. Do not mention legal action.
4. Ask for payment status or expected payment date.
5. Return JSON: {"subject":"...","body":"..."}`;
  const user = `Customer: ${invoice.customerName}
Invoice number: ${invoice.invoiceNumber ?? "(no number)"}
Amount: ${fmtMoney(invoice.totalAmount, invoice.currency)}
Due date: ${fmtDate(invoice.dueDate)}
Days overdue: ${overdue}
From business: ${businessName}`;

  const raw = await aiComplete(system, user, 600);
  if (raw) {
    const parsed = parseJsonBlock<{ subject: string; body: string }>(raw);
    if (parsed?.body) return { ...parsed, engine: "anthropic" as const };
  }
  return { ...templateReminder(invoice, tone, businessName, overdue), engine: "mock" as const };
}

function templateReminder(invoice: Invoice, tone: Tone, businessName: string, overdue: number) {
  const amount = fmtMoney(invoice.totalAmount, invoice.currency);
  const num = invoice.invoiceNumber ?? "our invoice";
  const due = fmtDate(invoice.dueDate);

  if (tone === "polite") {
    return {
      subject: `Friendly reminder — invoice ${num} (${amount})`,
      body: `Hi ${invoice.customerName},\n\nI hope you're well. This is a gentle reminder that invoice ${num} for ${amount} was due on ${due}${overdue ? ` and is now ${overdue} days past due` : ""}.\n\nIf payment is already on its way, please ignore this note. Otherwise, could you share an expected payment date?\n\nThank you,\n${businessName}`,
    };
  }
  if (tone === "firm") {
    return {
      subject: `Overdue: invoice ${num} — ${amount} outstanding`,
      body: `Hi ${invoice.customerName},\n\nInvoice ${num} for ${amount} was due on ${due} and is now ${overdue} days overdue. We haven't received payment or heard from you about it.\n\nPlease arrange payment, or let us know the payment status and an expected date this week.\n\nRegards,\n${businessName}`,
    };
  }
  return {
    subject: `Final reminder: invoice ${num} — ${amount}`,
    body: `Dear ${invoice.customerName},\n\nThis is a final reminder that invoice ${num} for ${amount}, due ${due}, remains unpaid after ${overdue} days.\n\nPlease settle the invoice or contact us immediately with your expected payment date so we can keep the account in good standing.\n\nRegards,\n${businessName}`,
  };
}
