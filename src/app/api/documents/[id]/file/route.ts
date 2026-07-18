import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { readUpload } from "@/lib/files";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const doc = await db.document.findFirst({ where: { id, businessId: auth.businessId } });
  if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const data = await readUpload(doc.fileUrl);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "content-type": doc.mimeType,
        "content-disposition": `inline; filename="${doc.fileName}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing on disk (seeded demo documents have no file)." }, { status: 404 });
  }
}
