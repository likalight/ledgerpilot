import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";
import { ExtractButton } from "@/components/ExtractButton";
import { DocumentReview } from "@/components/DocumentReview";
import type { ExtractionResult } from "@/lib/agents/extraction";

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { business } = await requireBusiness();
  const { id } = await params;
  const doc = await db.document.findFirst({ where: { id, businessId: business.id } });
  if (!doc) notFound();

  const extraction: ExtractionResult | null = doc.extractionJson ? JSON.parse(doc.extractionJson) : null;
  const reviewable = doc.status === "extracted" || doc.status === "needs_review";

  return (
    <div className="space-y-5">
      <header>
        <p className="lp-eyebrow mb-1">
          <Link href="/documents" className="underline">Documents</Link> · uploaded {fmtDate(doc.createdAt)}
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="lp-display text-[28px] break-all">{doc.fileName}</h1>
          <StatusChip status={doc.status} />
          {doc.confidence != null && (
            <span className="lp-mono" style={{ color: doc.confidence >= 0.8 ? "var(--state-trusted)" : "var(--state-contested)" }}>
              confidence {Math.round(doc.confidence * 100)}%
            </span>
          )}
        </div>
      </header>

      {doc.status === "uploaded" || doc.status === "rejected" ? (
        <div className="lp-card p-5">
          <p className="text-[14px] mb-3">
            This document hasn&apos;t been extracted yet. Run the extraction agent to read
            its fields — you&apos;ll review everything before any record is created.
          </p>
          <ExtractButton documentId={doc.id} />
        </div>
      ) : null}

      {extraction && (extraction.missing_fields.length > 0 || extraction.warnings.length > 0) && (
        <div className="lp-card-flat p-4 border-l-2" style={{ borderLeftColor: "var(--state-contested)" }}>
          {extraction.missing_fields.length > 0 && (
            <p className="text-[13.5px]">
              <span className="lp-eyebrow" style={{ color: "var(--state-contested)" }}>Missing fields · </span>
              {extraction.missing_fields.join(", ")}
            </p>
          )}
          {extraction.warnings.map((w) => (
            <p key={w} className="text-[13.5px] mt-1" style={{ color: "var(--ink-2)" }}>⚠ {w}</p>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {extraction && reviewable && (
          <section className="lp-card p-5">
            <p className="lp-eyebrow mb-3">Review extracted fields</p>
            <DocumentReview documentId={doc.id} extraction={extraction} />
          </section>
        )}
        {extraction && !reviewable && (
          <section className="lp-card-flat p-5">
            <p className="lp-eyebrow mb-3">Extraction result ({doc.status})</p>
            <dl>
              <div className="lp-kv"><dt>Type</dt><dd>{extraction.document_type}</dd></div>
              <div className="lp-kv"><dt>Counterparty</dt><dd>{extraction.counterparty_name}</dd></div>
              <div className="lp-kv"><dt>Number</dt><dd>{extraction.invoice_number ?? "—"}</dd></div>
              <div className="lp-kv"><dt>Subtotal</dt><dd>{extraction.subtotal?.toFixed(2)}</dd></div>
              <div className="lp-kv"><dt>GST</dt><dd>{extraction.gst_amount?.toFixed(2)}</dd></div>
              <div className="lp-kv"><dt>Total</dt><dd>{extraction.total_amount?.toFixed(2)}</dd></div>
            </dl>
          </section>
        )}

        <section className="lp-panel p-4">
          <p className="lp-eyebrow mb-2" style={{ color: "var(--panel-ink-muted)" }}>Source text</p>
          <pre className="lp-console-text whitespace-pre-wrap max-h-[420px] overflow-y-auto" style={{ color: "var(--panel-ink-muted)" }}>
            {doc.extractedText?.slice(0, 4000) || "No text extracted."}
          </pre>
          <p className="lp-console-text mt-3">
            <a href={`/api/documents/${doc.id}/file`} target="_blank" className="underline" style={{ color: "var(--accent-sage)" }}>
              open original file →
            </a>
          </p>
        </section>
      </div>
    </div>
  );
}
