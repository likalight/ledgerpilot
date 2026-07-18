import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { draftReminder, type Tone } from "@/lib/agents/reminder";

const Body = z.object({ tone: z.enum(["polite", "firm", "final"]).default("polite") });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const invoice = await db.invoice.findFirst({ where: { id, businessId: auth.businessId } });
  if (!invoice) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  const tone: Tone = parsed.success ? parsed.data.tone : "polite";
  const business = await db.business.findUniqueOrThrow({ where: { id: auth.businessId } });
  const draft = await draftReminder(invoice, tone, business.name);

  const reminder = await db.reminder.create({
    data: {
      businessId: auth.businessId,
      invoiceId: id,
      tone,
      subject: draft.subject,
      body: draft.body,
      status: "draft",
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "ai",
    actorId: draft.engine,
    action: "reminder_drafted",
    entityType: "reminder",
    entityId: reminder.id,
    after: { tone, subject: draft.subject },
    reason: `Drafted with ${draft.engine} engine for invoice ${invoice.invoiceNumber ?? id}. Not sent — awaiting user.`,
  });
  return NextResponse.json({ ok: true, reminder });
}
