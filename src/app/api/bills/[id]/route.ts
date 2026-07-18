import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  category: z.string().nullable().optional(),
  paymentStatus: z.enum(["paid", "unpaid"]).optional(),
  gstTreatment: z.string().optional(),
  supplierName: z.string().min(1).optional(),
  totalAmount: z.coerce.number().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const before = await db.bill.findFirst({ where: { id, businessId: auth.businessId } });
  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid fields." }, { status: 400 });
  const bill = await db.bill.update({ where: { id }, data: parsed.data });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "bill_updated",
    entityType: "bill",
    entityId: id,
    before: { category: before.category, paymentStatus: before.paymentStatus },
    after: parsed.data,
  });
  return NextResponse.json({ ok: true, bill });
}
