import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession, createSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  name: z.string().min(1),
  uen: z.string().optional(),
  gstRegistered: z.boolean().default(false),
  gstRegistrationNumber: z.string().optional(),
  peppolId: z.string().optional(),
  businessType: z.string().optional(),
  industry: z.string().optional(),
  baseCurrency: z.string().default("SGD"),
  fiscalYearStartMonth: z.coerce.number().min(1).max(12).default(1),
  manualCashBalance: z.coerce.number().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Business name is required." }, { status: 400 });

  const business = await db.business.create({
    data: {
      ...parsed.data,
      members: { create: { userId: session.userId, role: "owner" } },
    },
  });
  await createSession(session.userId, business.id);
  await logAudit({
    businessId: business.id,
    actorType: "user",
    actorId: session.userId,
    action: "business_created",
    entityType: "business",
    entityId: business.id,
    after: parsed.data,
  });
  return NextResponse.json({ ok: true, id: business.id });
}
