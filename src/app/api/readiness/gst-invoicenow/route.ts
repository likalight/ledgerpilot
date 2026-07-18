import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { computeReadiness } from "@/lib/agents/readiness";

export async function GET() {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const [business, invoices] = await Promise.all([
    db.business.findUniqueOrThrow({ where: { id: auth.businessId } }),
    db.invoice.findMany({ where: { businessId: auth.businessId, status: { not: "cancelled" } } }),
  ]);
  return NextResponse.json(computeReadiness(business, invoices));
}
