import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  document_type: z.enum(["sales_invoice", "supplier_bill", "receipt"]),
  counterparty_name: z.string().min(1),
  counterparty_uen: z.string().nullable().optional(),
  invoice_number: z.string().nullable().optional(),
  issue_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  currency: z.string().default("SGD"),
  subtotal: z.coerce.number().default(0),
  gst_amount: z.coerce.number().default(0),
  total_amount: z.coerce.number().default(0),
  gst_treatment: z.string().default("unknown"),
  category: z.string().nullable().optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const doc = await db.document.findFirst({ where: { id, businessId: auth.businessId } });
  if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please fill in the document type, counterparty and amounts." }, { status: 400 });
  }
  const f = parsed.data;
  const issue = f.issue_date ? new Date(f.issue_date) : null;
  const due = f.due_date ? new Date(f.due_date) : null;

  // Log user edits vs the AI extraction before finalising.
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "extraction_approved",
    entityType: "document",
    entityId: id,
    before: doc.extractionJson ? JSON.parse(doc.extractionJson) : null,
    after: f,
  });

  let createdId: string;
  let createdType: string;
  if (f.document_type === "sales_invoice") {
    const inv = await db.invoice.create({
      data: {
        businessId: auth.businessId,
        documentId: id,
        customerName: f.counterparty_name,
        customerUen: f.counterparty_uen ?? null,
        invoiceNumber: f.invoice_number ?? null,
        issueDate: issue,
        dueDate: due,
        currency: f.currency,
        subtotal: f.subtotal,
        gstAmount: f.gst_amount,
        totalAmount: f.total_amount,
        gstTreatment: f.gst_treatment,
        status: due && due < new Date() ? "overdue" : "sent",
      },
    });
    createdId = inv.id;
    createdType = "invoice";
    await logAudit({ businessId: auth.businessId, actorType: "user", actorId: auth.userId, action: "invoice_created", entityType: "invoice", entityId: inv.id, after: f });
  } else {
    const bill = await db.bill.create({
      data: {
        businessId: auth.businessId,
        documentId: id,
        supplierName: f.counterparty_name,
        supplierUen: f.counterparty_uen ?? null,
        billNumber: f.invoice_number ?? null,
        issueDate: issue,
        dueDate: due,
        currency: f.currency,
        category: f.category ?? null,
        subtotal: f.subtotal,
        gstAmount: f.gst_amount,
        totalAmount: f.total_amount,
        gstTreatment: f.gst_treatment,
        paymentStatus: f.document_type === "receipt" ? "paid" : "unpaid",
      },
    });
    createdId = bill.id;
    createdType = "bill";
    await logAudit({ businessId: auth.businessId, actorType: "user", actorId: auth.userId, action: "bill_created", entityType: "bill", entityId: bill.id, after: f });
  }

  await db.document.update({ where: { id }, data: { status: "approved", docType: f.document_type } });
  return NextResponse.json({ ok: true, createdType, createdId });
}
