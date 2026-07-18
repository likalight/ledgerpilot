import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({ status: z.enum(["draft", "sent"]) });

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const rem = await db.reminder.findFirst({ where: { id, businessId: auth.businessId } });
  if (!rem) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 });

  await db.reminder.update({ where: { id }, data: { status: parsed.data.status } });
  if (parsed.data.status === "sent") {
    await logAudit({
      businessId: auth.businessId,
      actorType: "user",
      actorId: auth.userId,
      action: "reminder_marked_sent",
      entityType: "reminder",
      entityId: id,
      reason: "User confirmed they sent the reminder themselves (LedgerPilot never sends automatically).",
    });
  }
  return NextResponse.json({ ok: true });
}
