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

  await db.reconciliation.update({ where: { id }, data: { status: "rejected" } });
  await db.bankTransaction.update({ where: { id: rec.bankTransactionId }, data: { matchStatus: "unmatched" } });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "reconciliation_rejected",
    entityType: "reconciliation",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
