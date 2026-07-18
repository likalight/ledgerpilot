import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { computeReadiness } from "@/lib/agents/readiness";

export async function GET(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "json";

  const [business, invoices] = await Promise.all([
    db.business.findUniqueOrThrow({ where: { id: auth.businessId } }),
    db.invoice.findMany({ where: { businessId: auth.businessId, status: { not: "cancelled" } } }),
  ]);
  const readiness = computeReadiness(business, invoices);

  if (format === "csv") {
    const rows = [
      ["invoice_id", "invoice_number", "customer", "total", "gst", "missing_fields", "warnings"],
      ...invoices.map((inv) => {
        const r = readiness.invoices.find((x) => x.invoiceId === inv.id);
        return [inv.id, inv.invoiceNumber ?? "", inv.customerName, inv.totalAmount.toFixed(2), inv.gstAmount.toFixed(2), r?.missing.join("; ") ?? "", r?.warnings.join("; ") ?? ""];
      }),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv",
        "content-disposition": 'attachment; filename="ledgerpilot-readiness.csv"',
      },
    });
  }

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    business: { name: business.name, uen: business.uen, gstRegistered: business.gstRegistered, gstRegistrationNumber: business.gstRegistrationNumber, peppolId: business.peppolId },
    readiness,
  });
}
