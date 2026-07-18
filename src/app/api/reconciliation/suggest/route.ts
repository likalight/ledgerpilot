import { NextResponse } from "next/server";
import { apiAuth } from "@/lib/session";
import { suggestReconciliations } from "@/lib/agents/reconcile";

export async function POST() {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const created = await suggestReconciliations(auth.businessId);
  return NextResponse.json({ ok: true, created });
}
