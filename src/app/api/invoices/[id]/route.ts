import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  customerName: z.string().min(1).optional(),
  customerUen: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  issueDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  subtotal: z.coerce.number().optional(),
  gstAmount: z.coerce.number().optional(),
  totalAmount: z.coerce.number().optional(),
  status: z.string().optional(),
  gstTreatment: z.string().optional(),
});

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const invoice = await db.invoice.findFirst({
    where: { id, businessId: auth.businessId },
    include: { reminders: { orderBy: { createdAt: "desc" } } },
  });
  if (!invoice) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ invoice });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const before = await db.invoice.findFirst({ where: { id, businessId: auth.businessId } });
  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid fields." }, { status: 400 });
  const f = parsed.data;
  const invoice = await db.invoice.update({
    where: { id },
    data: {
      ...f,
      issueDate: f.issueDate === undefined ? undefined : f.issueDate ? new Date(f.issueDate) : null,
      dueDate: f.dueDate === undefined ? undefined : f.dueDate ? new Date(f.dueDate) : null,
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "invoice_updated",
    entityType: "invoice",
    entityId: id,
    before,
    after: f,
  });
  return NextResponse.json({ ok: true, invoice });
}
