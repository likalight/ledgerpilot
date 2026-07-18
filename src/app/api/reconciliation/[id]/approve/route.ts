import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const rec = await db.reconciliation.findFirst({ where: { id, businessId: auth.businessId } });
  if (!rec) return NextResponse.json({ error: "Not found." }, { status: 404 });

  await db.reconciliation.update({ where: { id }, data: { status: "approved" } });
  await db.bankTransaction.update({ where: { id: rec.bankTransactionId }, data: { matchStatus: "matched" } });
  if (rec.invoiceId) {
    await db.invoice.update({ where: { id: rec.invoiceId }, data: { status: "paid" } });
  }
  if (rec.billId) {
    await db.bill.update({ where: { id: rec.billId }, data: { paymentStatus: "paid" } });
  }
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "reconciliation_approved",
    entityType: "reconciliation",
    entityId: id,
    after: { invoiceId: rec.invoiceId, billId: rec.billId },
    reason: rec.invoiceId ? "Linked invoice marked paid." : rec.billId ? "Linked bill marked paid." : null,
  });
  return NextResponse.json({ ok: true });
}
