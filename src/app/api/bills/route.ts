import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  supplierName: z.string().min(1),
  billNumber: z.string().optional(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  category: z.string().optional(),
  subtotal: z.coerce.number().default(0),
  gstAmount: z.coerce.number().default(0),
  totalAmount: z.coerce.number().default(0),
  paymentStatus: z.enum(["paid", "unpaid"]).default("unpaid"),
  gstTreatment: z.string().default("unknown"),
});

export async function GET() {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const bills = await db.bill.findMany({
    where: { businessId: auth.businessId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ bills });
}

export async function POST(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Supplier name is required." }, { status: 400 });
  const f = parsed.data;
  const bill = await db.bill.create({
    data: {
      businessId: auth.businessId,
      supplierName: f.supplierName,
      billNumber: f.billNumber ?? null,
      issueDate: f.issueDate ? new Date(f.issueDate) : null,
      dueDate: f.dueDate ? new Date(f.dueDate) : null,
      category: f.category ?? null,
      subtotal: f.subtotal,
      gstAmount: f.gstAmount,
      totalAmount: f.totalAmount,
      paymentStatus: f.paymentStatus,
      gstTreatment: f.gstTreatment,
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "bill_created",
    entityType: "bill",
    entityId: bill.id,
    after: f,
  });
  return NextResponse.json({ ok: true, id: bill.id });
}
