import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtMoney, fmtDate } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";
import { BillCategoryEditor, BillPaidToggle } from "@/components/BillRow";

export default async function BillsPage() {
  const { business } = await requireBusiness();
  const bills = await db.bill.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <header>
        <p className="lp-eyebrow mb-1">Money you owe · expenses</p>
        <h1 className="lp-display text-[34px]">Bills</h1>
      </header>

      <div className="lp-card-flat overflow-x-auto">
        <table className="lp-table">
          <thead>
            <tr><th>Supplier</th><th>Number</th><th>Category</th><th>Due</th><th className="num">Total</th><th>GST</th><th>Status</th><th>Receipt</th><th></th></tr>
          </thead>
          <tbody>
            {bills.length === 0 && (
              <tr><td colSpan={9} className="text-center py-8" style={{ color: "var(--ink-3)" }}>
                No bills yet. Upload supplier bills or receipts on the Documents page.
              </td></tr>
            )}
            {bills.map((b) => (
              <tr key={b.id}>
                <td className="font-medium">{b.supplierName}</td>
                <td className="lp-mono">{b.billNumber ?? "—"}</td>
                <td><BillCategoryEditor billId={b.id} category={b.category} /></td>
                <td className="lp-mono">{fmtDate(b.dueDate)}</td>
                <td className="num">{fmtMoney(b.totalAmount, b.currency)}</td>
                <td className="lp-mono">{b.gstTreatment.replace(/_/g, " ")}</td>
                <td><StatusChip status={b.paymentStatus} /></td>
                <td>
                  {b.documentId
                    ? <span className="lp-chip lp-chip-trusted">attached</span>
                    : <span className="lp-chip lp-chip-contested">missing</span>}
                </td>
                <td className="text-right"><BillPaidToggle billId={b.id} paymentStatus={b.paymentStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
