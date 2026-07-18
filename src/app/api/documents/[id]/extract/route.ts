import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { runExtraction } from "@/lib/agents/extraction";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = await ctx.params;
  const doc = await db.document.findFirst({ where: { id, businessId: auth.businessId } });
  if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  await db.document.update({ where: { id }, data: { status: "processing" } });
  const { result, engine } = await runExtraction(doc.extractedText ?? "", doc.fileName);
  const needsReview = result.confidence < 0.8 || result.missing_fields.length > 0 || result.warnings.length > 0;

  await db.document.update({
    where: { id },
    data: {
      status: needsReview ? "needs_review" : "extracted",
      docType: result.document_type,
      extractionJson: JSON.stringify(result),
      confidence: result.confidence,
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "ai",
    actorId: engine,
    action: "ai_extraction_completed",
    entityType: "document",
    entityId: id,
    after: result,
    reason: `Extraction engine: ${engine}. Confidence ${result.confidence}.`,
  });
  return NextResponse.json({ ok: true, result, engine });
}
