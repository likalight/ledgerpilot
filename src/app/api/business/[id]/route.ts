import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  name: z.string().min(1).optional(),
  uen: z.string().nullable().optional(),
  gstRegistered: z.boolean().optional(),
  gstRegistrationNumber: z.string().nullable().optional(),
  peppolId: z.string().nullable().optional(),
  businessType: z.string().nullable().optional(),
  industry: z.string().nullable().optional(),
  baseCurrency: z.string().optional(),
  fiscalYearStartMonth: z.coerce.number().min(1).max(12).optional(),
  manualCashBalance: z.coerce.number().nullable().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  const { id } = await ctx.params;
  if (!auth || auth.businessId !== id) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid fields." }, { status: 400 });

  const before = await db.business.findUnique({ where: { id } });
  const business = await db.business.update({ where: { id }, data: parsed.data });
  await logAudit({
    businessId: id,
    actorType: "user",
    actorId: auth.userId,
    action: "business_updated",
    entityType: "business",
    entityId: id,
    before,
    after: parsed.data,
  });
  return NextResponse.json({ ok: true, business });
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  const { id } = await ctx.params;
  if (!auth || auth.businessId !== id) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const business = await db.business.findUnique({ where: { id } });
  return NextResponse.json({ business });
}
