import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  customerName: z.string().min(1),
  customerUen: z.string().optional(),
  invoiceNumber: z.string().optional(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  currency: z.string().default("SGD"),
  subtotal: z.coerce.number().default(0),
  gstAmount: z.coerce.number().default(0),
  totalAmount: z.coerce.number().default(0),
  status: z.string().default("draft"),
  gstTreatment: z.string().default("unknown"),
});

export async function GET() {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const invoices = await db.invoice.findMany({
    where: { businessId: auth.businessId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ invoices });
}

export async function POST(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
  const f = parsed.data;
  const invoice = await db.invoice.create({
    data: {
      businessId: auth.businessId,
      customerName: f.customerName,
      customerUen: f.customerUen ?? null,
      invoiceNumber: f.invoiceNumber ?? null,
      issueDate: f.issueDate ? new Date(f.issueDate) : null,
      dueDate: f.dueDate ? new Date(f.dueDate) : null,
      currency: f.currency,
      subtotal: f.subtotal,
      gstAmount: f.gstAmount,
      totalAmount: f.totalAmount,
      status: f.status,
      gstTreatment: f.gstTreatment,
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "invoice_created",
    entityType: "invoice",
    entityId: invoice.id,
    after: f,
  });
  return NextResponse.json({ ok: true, id: invoice.id });
}
