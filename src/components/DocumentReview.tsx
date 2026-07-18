"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ExtractionResult } from "@/lib/agents/extraction";

export function DocumentReview({ documentId, extraction }: { documentId: string; extraction: ExtractionResult }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    document_type: (["sales_invoice", "supplier_bill", "receipt"].includes(extraction.document_type)
      ? extraction.document_type
      : "supplier_bill") as "sales_invoice" | "supplier_bill" | "receipt",
    counterparty_name: extraction.counterparty_name ?? "",
    counterparty_uen: extraction.counterparty_uen ?? "",
    invoice_number: extraction.invoice_number ?? "",
    issue_date: extraction.issue_date ?? "",
    due_date: extraction.due_date ?? "",
    currency: extraction.currency || "SGD",
    subtotal: extraction.subtotal ?? 0,
    gst_amount: extraction.gst_amount ?? 0,
    total_amount: extraction.total_amount ?? 0,
    gst_treatment: extraction.gst_treatment ?? "unknown",
    category: extraction.line_items?.[0]?.category_suggestion ?? "",
  });

  function set<K extends keyof typeof f>(key: K, value: (typeof f)[K]) {
    setF((prev) => ({ ...prev, [key]: value }));
  }

  async function act(action: "approve" | "reject") {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/documents/${documentId}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: action === "approve" ? JSON.stringify(f) : undefined,
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Action failed.");
      return;
    }
    if (action === "approve") {
      router.push(data.createdType === "invoice" ? "/invoices" : "/bills");
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="lp-label">Document type</label>
          <select className="lp-select" value={f.document_type} onChange={(e) => set("document_type", e.target.value as typeof f.document_type)}>
            <option value="sales_invoice">Sales invoice (money owed to you)</option>
            <option value="supplier_bill">Supplier bill (money you owe)</option>
            <option value="receipt">Receipt (already paid)</option>
          </select>
        </div>
        <div>
          <label className="lp-label">Counterparty</label>
          <input className="lp-input" value={f.counterparty_name} onChange={(e) => set("counterparty_name", e.target.value)} />
        </div>
        <div>
          <label className="lp-label">Counterparty UEN</label>
          <input className="lp-input" value={f.counterparty_uen} onChange={(e) => set("counterparty_uen", e.target.value)} />
        </div>
        <div>
          <label className="lp-label">Invoice / bill number</label>
          <input className="lp-input" value={f.invoice_number} onChange={(e) => set("invoice_number", e.target.value)} />
        </div>
        <div>
          <label className="lp-label">Issue date</label>
          <input className="lp-input" type="date" value={f.issue_date} onChange={(e) => set("issue_date", e.target.value)} />
        </div>
        <div>
          <label className="lp-label">Due date</label>
          <input className="lp-input" type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} />
        </div>
        <div>
          <label className="lp-label">Subtotal (S$)</label>
          <input className="lp-input" type="number" step="0.01" value={f.subtotal} onChange={(e) => set("subtotal", Number(e.target.value))} />
        </div>
        <div>
          <label className="lp-label">GST amount (S$)</label>
          <input className="lp-input" type="number" step="0.01" value={f.gst_amount} onChange={(e) => set("gst_amount", Number(e.target.value))} />
        </div>
        <div>
          <label className="lp-label">Total (S$)</label>
          <input className="lp-input" type="number" step="0.01" value={f.total_amount} onChange={(e) => set("total_amount", Number(e.target.value))} />
        </div>
        <div>
          <label className="lp-label">GST treatment</label>
          <select className="lp-select" value={f.gst_treatment} onChange={(e) => set("gst_treatment", e.target.value as typeof f.gst_treatment)}>
            <option value="standard_rated">Standard rated (9%)</option>
            <option value="zero_rated">Zero rated</option>
            <option value="exempt">Exempt</option>
            <option value="out_of_scope">Out of scope</option>
            <option value="unknown">Unknown — review with accountant</option>
          </select>
        </div>
        {f.document_type !== "sales_invoice" && (
          <div className="sm:col-span-2">
            <label className="lp-label">Expense category</label>
            <input className="lp-input" value={f.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Software & subscriptions" />
          </div>
        )}
      </div>

      {error && <p className="text-[13px]" style={{ color: "var(--state-quarantined)" }}>{error}</p>}

      <div className="flex gap-2 pt-1">
        <button className="lp-btn lp-btn-primary" disabled={busy} onClick={() => act("approve")}>
          {busy ? "Working…" : "Approve & create record"}
        </button>
        <button className="lp-btn lp-btn-danger" disabled={busy} onClick={() => act("reject")}>
          Reject extraction
        </button>
      </div>
      <p className="text-[12.5px]" style={{ color: "var(--ink-3)" }}>
        Approving creates a{f.document_type === "sales_invoice" ? "n invoice" : " bill"} from these
        fields. Your edits and the original AI output are both kept in the audit log.
      </p>
    </div>
  );
}
