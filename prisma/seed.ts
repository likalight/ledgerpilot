// Seed demo data: demo@ledgerpilot.sg / demo1234
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const DAY = 86_400_000;
const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY);
const daysAhead = (n: number) => new Date(now.getTime() + n * DAY);

async function main() {
  const user = await db.user.upsert({
    where: { email: "demo@ledgerpilot.sg" },
    update: {},
    create: {
      email: "demo@ledgerpilot.sg",
      name: "Demo Owner",
      passwordHash: await bcrypt.hash("demo1234", 10),
    },
  });

  const existing = await db.businessMember.findFirst({ where: { userId: user.id } });
  if (existing) {
    console.log("Demo data already seeded — skipping.");
    return;
  }

  const business = await db.business.create({
    data: {
      name: "Kestrel Studio Pte Ltd",
      uen: "202412345A",
      gstRegistered: true,
      gstRegistrationNumber: "M9-1234567-8",
      peppolId: "0195:SGUEN202412345A",
      businessType: "Private limited (Pte Ltd)",
      industry: "Design consultancy",
      baseCurrency: "SGD",
      fiscalYearStartMonth: 1,
      manualCashBalance: 28450.75,
      members: { create: { userId: user.id, role: "owner" } },
    },
  });
  const bid = business.id;

  // Two example documents (mocked extractions, no physical file on disk)
  const doc1 = await db.document.create({
    data: {
      businessId: bid,
      fileName: "meridian-invoice-INV-2026-014.pdf",
      fileUrl: "seed-no-file",
      mimeType: "application/pdf",
      status: "approved",
      docType: "sales_invoice",
      confidence: 0.94,
      extractedText: "Kestrel Studio Pte Ltd\nInvoice INV-2026-014\nBill to: Meridian Retail Group\nSubtotal S$4,500.00\nGST (9%) S$405.00\nTotal S$4,905.00",
      extractionJson: JSON.stringify({ document_type: "sales_invoice", counterparty_name: "Meridian Retail Group", total_amount: 4905, gst_amount: 405, confidence: 0.94, missing_fields: [], warnings: [] }),
    },
  });
  const doc2 = await db.document.create({
    data: {
      businessId: bid,
      fileName: "figma-receipt-june.pdf",
      fileUrl: "seed-no-file",
      mimeType: "application/pdf",
      status: "needs_review",
      docType: "receipt",
      confidence: 0.66,
      extractedText: "Figma Inc.\nReceipt\nProfessional plan, monthly\nTotal USD 45.00\nPaid by card ending 4421",
      extractionJson: JSON.stringify({
        document_type: "receipt", counterparty_name: "Figma Inc.", counterparty_uen: null,
        invoice_number: null, issue_date: null, due_date: null, currency: "SGD",
        subtotal: 61.2, gst_amount: 0, total_amount: 61.2, gst_treatment: "out_of_scope",
        line_items: [{ description: "Figma Professional plan", quantity: 1, unit_price: 61.2, amount: 61.2, gst_amount: 0, category_suggestion: "Software & subscriptions" }],
        confidence: 0.66, missing_fields: ["invoice_number", "issue_date"],
        warnings: ["Amount was in USD — converted estimate, please verify.", "Extracted by offline mock engine — verify all fields before approving."],
      }),
    },
  });

  // Three invoices: one paid, one unpaid (due ahead), one overdue
  await db.invoice.create({
    data: {
      businessId: bid, documentId: doc1.id, customerName: "Meridian Retail Group",
      invoiceNumber: "INV-2026-014", issueDate: daysAgo(40), dueDate: daysAgo(10),
      subtotal: 4500, gstAmount: 405, totalAmount: 4905, status: "paid", gstTreatment: "standard_rated",
    },
  });
  await db.invoice.create({
    data: {
      businessId: bid, customerName: "Harbourline Logistics",
      invoiceNumber: "INV-2026-015", issueDate: daysAgo(12), dueDate: daysAhead(18),
      subtotal: 6200, gstAmount: 558, totalAmount: 6758, status: "sent", gstTreatment: "standard_rated",
    },
  });
  const overdueInv = await db.invoice.create({
    data: {
      businessId: bid, customerName: "Tanjong Consulting LLP",
      invoiceNumber: "INV-2026-013", issueDate: daysAgo(55), dueDate: daysAgo(25),
      subtotal: 3200, gstAmount: 288, totalAmount: 3488, status: "overdue", gstTreatment: "standard_rated",
    },
  });

  // Three bills
  await db.bill.create({
    data: {
      businessId: bid, supplierName: "SP Group", billNumber: "SP-88231", issueDate: daysAgo(8),
      dueDate: daysAhead(6), category: "Rent & utilities", subtotal: 210.5, gstAmount: 18.95,
      totalAmount: 229.45, paymentStatus: "unpaid", gstTreatment: "standard_rated",
    },
  });
  await db.bill.create({
    data: {
      businessId: bid, supplierName: "AWS (Amazon Web Services)", billNumber: "AWS-JUN-2026", issueDate: daysAgo(15),
      dueDate: daysAgo(2), category: "Software & subscriptions", subtotal: 342.8, gstAmount: 30.85,
      totalAmount: 373.65, paymentStatus: "paid", gstTreatment: "standard_rated",
    },
  });
  await db.bill.create({
    data: {
      businessId: bid, supplierName: "Corporate Secretarial Partners", billNumber: "CSP-1097", issueDate: daysAgo(5),
      dueDate: daysAhead(25), category: "Professional services", subtotal: 600, gstAmount: 54,
      totalAmount: 654, paymentStatus: "unpaid", gstTreatment: "standard_rated",
    },
  });

  // Five bank transactions (one exactly matches the overdue invoice for reconciliation demo)
  await db.bankTransaction.createMany({
    data: [
      { businessId: bid, date: daysAgo(9), description: "FAST TRANSFER MERIDIAN RETAIL GROUP", amount: 4905, currency: "SGD", type: "credit", reference: "INV-2026-014", matchStatus: "unmatched" },
      { businessId: bid, date: daysAgo(3), description: "GIRO SP GROUP", amount: -229.45, currency: "SGD", type: "debit", reference: "SP-88231", matchStatus: "unmatched" },
      { businessId: bid, date: daysAgo(2), description: "TANJONG CONSULTING LLP TRF", amount: 3488, currency: "SGD", type: "credit", reference: "", matchStatus: "unmatched" },
      { businessId: bid, date: daysAgo(6), description: "CARD 4421 FIGMA.COM", amount: -61.2, currency: "SGD", type: "debit", reference: "", matchStatus: "unmatched" },
      { businessId: bid, date: daysAgo(1), description: "STRIPE PAYOUT", amount: 812.4, currency: "SGD", type: "credit", reference: "", matchStatus: "unmatched" },
    ],
  });

  // Audit log examples
  const audits: [string, string, string, string | null, string | null][] = [
    ["user", "business_created", "business", bid, null],
    ["user", "document_uploaded", "document", doc1.id, null],
    ["ai", "ai_extraction_completed", "document", doc1.id, "Extraction engine: mock. Confidence 0.94."],
    ["user", "extraction_approved", "document", doc1.id, null],
    ["user", "invoice_created", "invoice", overdueInv.id, null],
    ["user", "document_uploaded", "document", doc2.id, null],
    ["ai", "ai_extraction_completed", "document", doc2.id, "Extraction engine: mock. Confidence 0.66 — routed to review."],
  ];
  for (const [actorType, action, entityType, entityId, reason] of audits) {
    await db.auditLog.create({ data: { businessId: bid, actorType, action, entityType, entityId, reason } });
  }

  console.log("Seeded demo business:", business.name);
  console.log("Login: demo@ledgerpilot.sg / demo1234");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
