import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const document = await db.document.findFirst({ where: { id, businessId: auth.businessId } });
  if (!document) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ document });
}
