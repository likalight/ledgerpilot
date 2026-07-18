import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";

export async function GET() {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const transactions = await db.bankTransaction.findMany({
    where: { businessId: auth.businessId },
    orderBy: { date: "desc" },
    include: { reconciliations: { where: { status: "suggested" } } },
  });
  return NextResponse.json({ transactions });
}
