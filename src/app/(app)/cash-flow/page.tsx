import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtMoney, round2 } from "@/lib/money";

export default async function CashFlowPage() {
  const { business } = await requireBusiness();
  const now = new Date();
  const cash = business.manualCashBalance ?? 0;

  const [openInvoices, unpaidBills] = await Promise.all([
    db.invoice.findMany({ where: { businessId: business.id, status: { in: ["sent", "viewed", "overdue"] } } }),
    db.bill.findMany({ where: { businessId: business.id, paymentStatus: "unpaid" } }),
  ]);

  function window(days: number) {
    const end = new Date(now.getTime() + days * 86_400_000);
    // Receivables/payables due within the window; overdue items count as expected now.
    const receivable = round2(openInvoices.filter((i) => !i.dueDate || i.dueDate <= end).reduce((s, i) => s + i.totalAmount, 0));
    const payable = round2(unpaidBills.filter((b) => !b.dueDate || b.dueDate <= end).reduce((s, b) => s + b.totalAmount, 0));
    return { receivable, payable, projected: round2(cash + receivable - payable) };
  }

  const periods = [
    { label: "Next 7 days", ...window(7) },
    { label: "Next 30 days", ...window(30) },
    { label: "Next 90 days", ...window(90) },
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="lp-eyebrow mb-1">Projected cash = manual balance + expected receivables − upcoming payables</p>
        <h1 className="lp-display text-[34px]">Cash flow</h1>
      </header>

      <div className="lp-card p-4 max-w-[420px]">
        <p className="lp-eyebrow">Cash on hand (manual balance)</p>
        <p className="lp-mono text-[26px] mt-1">{fmtMoney(cash)}</p>
        <p className="text-[12.5px]" style={{ color: "var(--ink-3)" }}>
          Update this in Settings. Bank feeds arrive in a later version.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {periods.map((p) => (
          <div key={p.label} className="lp-card-flat p-4">
            <p className="lp-eyebrow mb-2">{p.label}</p>
            <dl>
              <div className="lp-kv"><dt>Expected in</dt><dd style={{ color: "var(--state-trusted)" }}>+{fmtMoney(p.receivable)}</dd></div>
              <div className="lp-kv"><dt>Expected out</dt><dd style={{ color: "var(--state-quarantined)" }}>−{fmtMoney(p.payable)}</dd></div>
              <div className="lp-kv"><dt>Projected cash</dt><dd className="font-semibold">{fmtMoney(p.projected)}</dd></div>
            </dl>
          </div>
        ))}
      </div>

      <p className="text-[12.5px] max-w-[640px]" style={{ color: "var(--ink-3)" }}>
        This forecast assumes every open invoice is collected and every unpaid bill is paid
        by its due date (overdue items are counted as expected now). It is a planning
        estimate from your approved records, not a guarantee.
      </p>
    </div>
  );
}
