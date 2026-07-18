import Link from "next/link";
import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/money";
import { StatusChip } from "@/components/StatusChip";
import { UploadButton } from "@/components/UploadButton";
import { ExtractButton } from "@/components/ExtractButton";

export default async function DocumentsPage() {
  const { business } = await requireBusiness();
  const docs = await db.document.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="lp-eyebrow mb-1">Invoices · receipts · supplier bills</p>
          <h1 className="lp-display text-[34px]">Documents</h1>
        </div>
        <UploadButton endpoint="/api/documents/upload" label="Upload document" accept=".pdf,.png,.jpg,.jpeg,.csv,.txt" />
      </header>

      <div className="lp-card-flat overflow-x-auto">
        <table className="lp-table">
          <thead>
            <tr><th>File</th><th>Type</th><th>Status</th><th>Confidence</th><th>Uploaded</th><th></th></tr>
          </thead>
          <tbody>
            {docs.length === 0 && (
              <tr><td colSpan={6} className="text-center py-8" style={{ color: "var(--ink-3)" }}>
                No documents yet. Upload a PDF invoice, receipt, or bill to start —
                the extraction agent will read it and you approve the result.
              </td></tr>
            )}
            {docs.map((d) => (
              <tr key={d.id}>
                <td><Link href={`/documents/${d.id}`} className="underline font-medium">{d.fileName}</Link></td>
                <td className="lp-mono">{d.docType.replace(/_/g, " ")}</td>
                <td><StatusChip status={d.status} /></td>
                <td className="lp-mono">{d.confidence != null ? `${Math.round(d.confidence * 100)}%` : "—"}</td>
                <td className="lp-mono">{fmtDate(d.createdAt)}</td>
                <td className="text-right">
                  {(d.status === "uploaded" || d.status === "rejected") && <ExtractButton documentId={d.id} small />}
                  {(d.status === "extracted" || d.status === "needs_review") && (
                    <Link href={`/documents/${d.id}`} className="lp-btn lp-btn-sm lp-btn-primary">Review</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
