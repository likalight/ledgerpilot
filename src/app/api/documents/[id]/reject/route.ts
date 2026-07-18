import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const doc = await db.document.findFirst({ where: { id, businessId: auth.businessId } });
  if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  await db.document.update({ where: { id }, data: { status: "rejected" } });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "extraction_rejected",
    entityType: "document",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
