import Link from "next/link";
import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtMoney, fmtDate, daysOverdue } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";
import { InvoiceActions } from "@/components/InvoiceActions";
import { NewInvoiceForm } from "@/components/NewInvoiceForm";

const FILTERS = ["all", "unpaid", "overdue", "paid", "draft"] as const;

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { business } = await requireBusiness();
  const { filter = "all" } = await searchParams;
  const now = new Date();

  const where = { businessId: business.id } as Record<string, unknown>;
  if (filter === "unpaid") where.status = { in: ["sent", "viewed", "overdue"] };
  if (filter === "overdue") Object.assign(where, { status: { in: ["sent", "viewed", "overdue"] }, dueDate: { lt: now } });
  if (filter === "paid") where.status = "paid";
  if (filter === "draft") where.status = "draft";

  const invoices = await db.invoice.findMany({ where, orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="lp-eyebrow mb-1">Money owed to you</p>
          <h1 className="lp-display text-[34px]">Invoices</h1>
        </div>
        <NewInvoiceForm />
      </header>

      <div className="flex gap-1.5">
        {FILTERS.map((tab) => (
          <Link key={tab} href={`/invoices${tab === "all" ? "" : `?filter=${tab}`}`}
            className="lp-btn lp-btn-sm"
            style={filter === tab
              ? { background: "var(--ink-0)", color: "var(--paper-0)" }
              : { border: "1px solid var(--line-0)" }}>
            {tab}
          </Link>
        ))}
      </div>

      <div className="lp-card-flat overflow-x-auto">
        <table className="lp-table">
          <thead>
            <tr><th>Number</th><th>Customer</th><th>Issued</th><th>Due</th><th className="num">Total</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {invoices.length === 0 && (
              <tr><td colSpan={7} className="text-center py-8" style={{ color: "var(--ink-3)" }}>
                No invoices match this filter.
              </td></tr>
            )}
            {invoices.map((inv) => {
              const od = inv.status !== "paid" && inv.status !== "cancelled" ? daysOverdue(inv.dueDate) : 0;
              return (
                <tr key={inv.id}>
                  <td className="lp-mono">{inv.invoiceNumber ?? inv.id.slice(-6)}</td>
                  <td className="font-medium">{inv.customerName}</td>
                  <td className="lp-mono">{fmtDate(inv.issueDate)}</td>
                  <td className="lp-mono">
                    {fmtDate(inv.dueDate)}
                    {od > 0 && <span className="ml-1" style={{ color: "var(--state-quarantined)" }}>+{od}d</span>}
                  </td>
                  <td className="num">{fmtMoney(inv.totalAmount, inv.currency)}</td>
                  <td><StatusChip status={od > 0 ? "overdue" : inv.status} /></td>
                  <td><InvoiceActions invoiceId={inv.id} status={inv.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
