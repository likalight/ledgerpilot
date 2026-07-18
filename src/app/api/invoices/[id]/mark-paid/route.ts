import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const before = await db.invoice.findFirst({ where: { id, businessId: auth.businessId } });
  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await db.invoice.update({ where: { id }, data: { status: "paid" } });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "invoice_marked_paid",
    entityType: "invoice",
    entityId: id,
    before: { status: before.status },
    after: { status: "paid" },
  });
  return NextResponse.json({ ok: true });
}
