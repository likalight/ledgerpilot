import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtMoney, fmtDate } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";
import { UploadButton } from "@/components/UploadButton";
import { MatchActions, SuggestMatchesButton } from "@/components/MatchActions";

export default async function BankTransactionsPage() {
  const { business } = await requireBusiness();
  const txns = await db.bankTransaction.findMany({
    where: { businessId: business.id },
    orderBy: { date: "desc" },
    include: {
      reconciliations: {
        where: { status: "suggested" },
        include: { invoice: true, bill: true },
      },
    },
  });

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="lp-eyebrow mb-1">CSV import · columns: date, description, amount, currency, transaction_type, reference</p>
          <h1 className="lp-display text-[34px]">Bank transactions</h1>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <SuggestMatchesButton />
          <UploadButton endpoint="/api/bank/upload-csv" label="Upload bank CSV" accept=".csv" />
        </div>
      </header>

      <div className="lp-card-flat overflow-x-auto">
        <table className="lp-table">
          <thead>
            <tr><th>Date</th><th>Description</th><th className="num">Amount</th><th>Status</th><th>Suggested match</th><th></th></tr>
          </thead>
          <tbody>
            {txns.length === 0 && (
              <tr><td colSpan={6} className="text-center py-8" style={{ color: "var(--ink-3)" }}>
                No bank transactions yet. Export a CSV from your bank portal and upload it here.
              </td></tr>
            )}
            {txns.map((t) => {
              const rec = t.reconciliations[0];
              return (
                <tr key={t.id}>
                  <td className="lp-mono">{fmtDate(t.date)}</td>
                  <td>{t.description}</td>
                  <td className="num" style={{ color: t.amount >= 0 ? "var(--state-trusted)" : "var(--ink-0)" }}>
                    {t.amount >= 0 ? "+" : ""}{fmtMoney(t.amount, t.currency)}
                  </td>
                  <td><StatusChip status={t.matchStatus} /></td>
                  <td className="text-[13px]">
                    {rec ? (
                      <>
                        <span className="font-medium">
                          {rec.invoice ? `Invoice ${rec.invoice.invoiceNumber ?? rec.invoiceId?.slice(-6)} · ${rec.invoice.customerName}`
                            : rec.bill ? `Bill ${rec.bill.billNumber ?? rec.billId?.slice(-6)} · ${rec.bill.supplierName}` : "—"}
                        </span>
                        <br />
                        <span className="lp-mono" style={{ color: "var(--ink-3)" }}>
                          {Math.round(rec.confidence * 100)}% · {rec.reason}
                        </span>
                      </>
                    ) : (
                      <span style={{ color: "var(--ink-4)" }}>—</span>
                    )}
                  </td>
                  <td className="text-right">{rec && <MatchActions reconciliationId={rec.id} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
