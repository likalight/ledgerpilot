// Reconciliation Agent — deterministic match suggestions between bank
// transactions and open invoices/bills (PRD FR9).

import { db } from "../db";
import { logAudit } from "../audit";

const DAY = 86_400_000;

function nameSimilar(a: string, b: string) {
  const na = a.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  const nb = b.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  if (!na || !nb) return false;
  if (na.includes(nb) || nb.includes(na)) return true;
  const words = nb.split(/\s+/).filter((w) => w.length > 3);
  return words.some((w) => na.includes(w));
}

export async function suggestReconciliations(businessId: string) {
  const [txns, invoices, bills] = await Promise.all([
    db.bankTransaction.findMany({ where: { businessId, matchStatus: "unmatched" } }),
    db.invoice.findMany({ where: { businessId, status: { notIn: ["paid", "cancelled"] } } }),
    db.bill.findMany({ where: { businessId, paymentStatus: "unpaid" } }),
  ]);

  let created = 0;
  for (const txn of txns) {
    const existing = await db.reconciliation.findFirst({
      where: { bankTransactionId: txn.id, status: "suggested" },
    });
    if (existing) continue;

    type Candidate = { invoiceId?: string; billId?: string; confidence: number; reason: string };
    let best: Candidate | null = null;

    // Inflows match invoices, outflows match bills.
    if (txn.amount > 0) {
      for (const inv of invoices) {
        const exactAmount = Math.abs(txn.amount - inv.totalAmount) < 0.01;
        const closeDate = inv.dueDate ? Math.abs(txn.date.getTime() - inv.dueDate.getTime()) < 21 * DAY : false;
        const similar = nameSimilar(txn.description, inv.customerName);
        let c: Candidate | null = null;
        if (exactAmount && (closeDate || similar)) {
          c = { invoiceId: inv.id, confidence: 0.95, reason: `Exact amount match with invoice ${inv.invoiceNumber ?? inv.id} and ${similar ? "matching customer name" : "close due date"}.` };
        } else if (exactAmount) {
          c = { invoiceId: inv.id, confidence: 0.75, reason: `Exact amount match with invoice ${inv.invoiceNumber ?? inv.id}.` };
        } else if (similar && Math.abs(txn.amount - inv.totalAmount) < inv.totalAmount * 0.05) {
          c = { invoiceId: inv.id, confidence: 0.55, reason: `Similar amount and customer name to invoice ${inv.invoiceNumber ?? inv.id}.` };
        }
        if (c && (!best || c.confidence > best.confidence)) best = c;
      }
    } else {
      for (const bill of bills) {
        const amt = Math.abs(txn.amount);
        const exactAmount = Math.abs(amt - bill.totalAmount) < 0.01;
        const similar = nameSimilar(txn.description, bill.supplierName);
        let c: Candidate | null = null;
        if (exactAmount && similar) {
          c = { billId: bill.id, confidence: 0.95, reason: `Exact amount and supplier name match with bill ${bill.billNumber ?? bill.id}.` };
        } else if (exactAmount) {
          c = { billId: bill.id, confidence: 0.7, reason: `Exact amount match with bill ${bill.billNumber ?? bill.id}.` };
        } else if (similar && Math.abs(amt - bill.totalAmount) < bill.totalAmount * 0.05) {
          c = { billId: bill.id, confidence: 0.55, reason: `Similar amount and supplier name to bill ${bill.billNumber ?? bill.id}.` };
        }
        if (c && (!best || c.confidence > best.confidence)) best = c;
      }
    }

    if (best) {
      const rec = await db.reconciliation.create({
        data: {
          businessId,
          bankTransactionId: txn.id,
          invoiceId: best.invoiceId ?? null,
          billId: best.billId ?? null,
          confidence: best.confidence,
          reason: best.reason,
          status: "suggested",
        },
      });
      await db.bankTransaction.update({ where: { id: txn.id }, data: { matchStatus: "suggested" } });
      await logAudit({
        businessId,
        actorType: "ai",
        action: "reconciliation_suggested",
        entityType: "reconciliation",
        entityId: rec.id,
        after: best,
        reason: best.reason,
      });
      created++;
    }
  }
  return created;
}
