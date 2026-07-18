// Compliance Readiness Agent — InvoiceNow/GST readiness checks (PRD FR14).
// Purely deterministic; no AI involved.

import type { Business, Invoice } from "@prisma/client";

export type ReadinessCheck = { label: string; ok: boolean; detail?: string };

export type InvoiceReadiness = {
  invoiceId: string;
  invoiceNumber: string | null;
  customerName: string;
  missing: string[];
  warnings: string[];
};

export function businessChecks(b: Business): ReadinessCheck[] {
  const checks: ReadinessCheck[] = [
    { label: "Business UEN present", ok: Boolean(b.uen) },
    { label: "GST registration status selected", ok: b.gstRegistered !== null },
    {
      label: "GST registration number present (required if GST registered)",
      ok: !b.gstRegistered || Boolean(b.gstRegistrationNumber),
    },
    {
      label: "Peppol ID present",
      ok: Boolean(b.peppolId),
      detail: b.peppolId ? undefined : "Needed for InvoiceNow e-invoicing via Peppol.",
    },
    { label: "Base currency set", ok: Boolean(b.baseCurrency) },
  ];
  return checks;
}

export function invoiceReadiness(inv: Invoice): InvoiceReadiness {
  const missing: string[] = [];
  const warnings: string[] = [];
  if (!inv.invoiceNumber) missing.push("invoice_number");
  if (!inv.issueDate) missing.push("issue_date");
  if (!inv.customerName) missing.push("customer_name");
  if (!inv.subtotal) missing.push("subtotal");
  if (inv.gstAmount == null) missing.push("gst_amount");
  if (!inv.totalAmount) missing.push("total_amount");
  if (inv.gstTreatment === "unknown") missing.push("gst_treatment");
  const sum = Math.round((inv.subtotal + inv.gstAmount) * 100) / 100;
  if (inv.totalAmount && Math.abs(sum - inv.totalAmount) > 0.02) {
    warnings.push(`Totals do not reconcile (subtotal + GST = ${sum.toFixed(2)}, total = ${inv.totalAmount.toFixed(2)}).`);
  }
  return {
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    customerName: inv.customerName,
    missing,
    warnings,
  };
}

export function computeReadiness(business: Business, invoices: Invoice[]) {
  const bChecks = businessChecks(business);
  const invResults = invoices.map(invoiceReadiness);
  const bScore = bChecks.filter((c) => c.ok).length / Math.max(1, bChecks.length);
  const cleanInvoices = invResults.filter((r) => r.missing.length === 0 && r.warnings.length === 0).length;
  const iScore = invoices.length ? cleanInvoices / invoices.length : 1;
  const score = Math.round((bScore * 0.5 + iScore * 0.5) * 100);
  return { score, businessChecks: bChecks, invoices: invResults };
}
