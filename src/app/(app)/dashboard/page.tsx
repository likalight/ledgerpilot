import Link from "next/link";
import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtMoney, fmtDate, round2 } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";

export default async function DashboardPage() {
  const { business } = await requireBusiness();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);

  const [unpaid, overdue, billsDue, monthInvoices, monthBills, needsReview, aiActions, recentDocs, qInvoices, qBills] =
    await Promise.all([
      db.invoice.aggregate({ where: { businessId: business.id, status: { in: ["sent", "viewed", "overdue"] } }, _sum: { totalAmount: true }, _count: true }),
      db.invoice.aggregate({ where: { businessId: business.id, status: { in: ["sent", "viewed", "overdue"] }, dueDate: { lt: now } }, _sum: { totalAmount: true }, _count: true }),
      db.bill.aggregate({ where: { businessId: business.id, paymentStatus: "unpaid", dueDate: { lte: soon } }, _sum: { totalAmount: true }, _count: true }),
      db.invoice.aggregate({ where: { businessId: business.id, issueDate: { gte: monthStart }, status: { not: "cancelled" } }, _sum: { totalAmount: true } }),
      db.bill.aggregate({ where: { businessId: business.id, issueDate: { gte: monthStart } }, _sum: { totalAmount: true } }),
      db.document.count({ where: { businessId: business.id, status: { in: ["extracted", "needs_review"] } } }),
      db.auditLog.findMany({ where: { businessId: business.id, actorType: "ai" }, orderBy: { createdAt: "desc" }, take: 6 }),
      db.document.findMany({ where: { businessId: business.id }, orderBy: { createdAt: "desc" }, take: 5 }),
      db.invoice.aggregate({ where: { businessId: business.id, issueDate: { gte: qStart }, status: { not: "cancelled" } }, _sum: { gstAmount: true } }),
      db.bill.aggregate({ where: { businessId: business.id, issueDate: { gte: qStart } }, _sum: { gstAmount: true } }),
    ]);

  const revenue = monthInvoices._sum.totalAmount ?? 0;
  const expenses = monthBills._sum.totalAmount ?? 0;
  const gstReserve = business.gstRegistered
    ? Math.max(0, round2((qInvoices._sum.gstAmount ?? 0) - (qBills._sum.gstAmount ?? 0)))
    : 0;
  const suggestedRecs = await db.reconciliation.count({ where: { businessId: business.id, status: "suggested" } });

  const cards = [
    { label: "Cash available", value: fmtMoney(business.manualCashBalance), sub: "manual balance", href: "/settings/business" },
    { label: "Unpaid invoices", value: fmtMoney(unpaid._sum.totalAmount ?? 0), sub: `${unpaid._count} open`, href: "/invoices" },
    { label: "Overdue invoices", value: fmtMoney(overdue._sum.totalAmount ?? 0), sub: `${overdue._count} overdue`, href: "/invoices?filter=overdue", alert: overdue._count > 0 },
    { label: "Bills due soon", value: fmtMoney(billsDue._sum.totalAmount ?? 0), sub: `${billsDue._count} within 14 days`, href: "/bills" },
    { label: "Est. GST reserve", value: business.gstRegistered ? fmtMoney(gstReserve) : "n/a", sub: business.gstRegistered ? "this quarter" : "not GST registered", href: "/readiness" },
    { label: "Needs review", value: String(needsReview + suggestedRecs), sub: `${needsReview} documents · ${suggestedRecs} matches`, href: "/documents", alert: needsReview + suggestedRecs > 0 },
  ];

  const suggestions: { label: string; href: string }[] = [];
  if (needsReview > 0) suggestions.push({ label: `Review ${needsReview} extracted document${needsReview > 1 ? "s" : ""}`, href: "/documents" });
  if (overdue._count > 0) suggestions.push({ label: `Draft reminders for ${overdue._count} overdue invoice${overdue._count > 1 ? "s" : ""}`, href: "/invoices?filter=overdue" });
  if (suggestedRecs > 0) suggestions.push({ label: `Approve ${suggestedRecs} reconciliation match${suggestedRecs > 1 ? "es" : ""}`, href: "/bank-transactions" });
  if (!suggestions.length) suggestions.push({ label: "Upload this week's receipts and bills", href: "/documents" });

  return (
    <div className="space-y-6">
      <header>
        <p className="lp-eyebrow mb-1">{business.name} · {fmtDate(now)}</p>
        <h1 className="lp-display text-[34px]">Dashboard</h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="lp-card p-4 block hover:bg-[var(--paper-0)]">
            <p className="lp-eyebrow">{c.label}</p>
            <p className="lp-mono text-[22px] mt-1" style={{ color: c.alert ? "var(--state-quarantined)" : "var(--ink-0)" }}>
              {c.value}
            </p>
            <p className="text-[12.5px]" style={{ color: "var(--ink-3)" }}>{c.sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="lp-card-flat p-4">
          <p className="lp-eyebrow mb-3">This month</p>
          <dl>
            <div className="lp-kv"><dt>Revenue invoiced</dt><dd>{fmtMoney(revenue)}</dd></div>
            <div className="lp-kv"><dt>Expenses recorded</dt><dd>{fmtMoney(expenses)}</dd></div>
            <div className="lp-kv"><dt>Net movement</dt><dd>{fmtMoney(round2(revenue - expenses))}</dd></div>
          </dl>
          <p className="lp-eyebrow mt-5 mb-2">Suggested next actions</p>
          <ul className="space-y-1.5">
            {suggestions.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="text-[13.5px] underline" style={{ color: "var(--state-trusted)" }}>
                  {s.label} →
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-panel p-4">
          <p className="lp-eyebrow mb-3" style={{ color: "var(--panel-ink-muted)" }}>Recent AI actions</p>
          {aiActions.length === 0 ? (
            <p className="lp-console-text" style={{ color: "var(--panel-ink-muted)" }}>
              No AI activity yet. Upload a document to put the agents to work.
            </p>
          ) : (
            <ul className="space-y-2">
              {aiActions.map((a) => (
                <li key={a.id} className="lp-console-text flex gap-2">
                  <span style={{ color: "var(--accent-sage)" }}>{a.action}</span>
                  <span style={{ color: "var(--panel-ink-faint)" }}>· {a.entityType}{a.entityId ? ` ${a.entityId.slice(-6)}` : ""} · {a.createdAt.toLocaleTimeString("en-SG", { hour12: false })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="lp-card-flat p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="lp-eyebrow">Recent uploads</p>
          <Link href="/documents" className="text-[13px] underline">All documents</Link>
        </div>
        {recentDocs.length === 0 ? (
          <p className="text-[13.5px]" style={{ color: "var(--ink-3)" }}>Nothing uploaded yet.</p>
        ) : (
          <table className="lp-table">
            <thead><tr><th>File</th><th>Type</th><th>Status</th><th>Uploaded</th></tr></thead>
            <tbody>
              {recentDocs.map((d) => (
                <tr key={d.id}>
                  <td><Link href={`/documents/${d.id}`} className="underline">{d.fileName}</Link></td>
                  <td className="lp-mono">{d.docType}</td>
                  <td><StatusChip status={d.status} /></td>
                  <td className="lp-mono">{fmtDate(d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
