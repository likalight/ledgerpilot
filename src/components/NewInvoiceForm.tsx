"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

export function NewInvoiceForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const subtotal = Number(fd.get("subtotal") || 0);
    const gstAmount = Number(fd.get("gstAmount") || 0);
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        customerName: fd.get("customerName"),
        invoiceNumber: fd.get("invoiceNumber") || undefined,
        issueDate: fd.get("issueDate") || undefined,
        dueDate: fd.get("dueDate") || undefined,
        subtotal,
        gstAmount,
        totalAmount: subtotal + gstAmount,
        status: fd.get("status"),
        gstTreatment: gstAmount > 0 ? "standard_rated" : "unknown",
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create invoice.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button className="lp-btn lp-btn-primary" onClick={() => setOpen(true)}>
        <Plus size={15} strokeWidth={1.75} /> New invoice
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="lp-card p-4 w-full grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
      <div className="col-span-2">
        <label className="lp-label">Customer</label>
        <input className="lp-input" name="customerName" required placeholder="Customer Pte Ltd" />
      </div>
      <div>
        <label className="lp-label">Invoice no.</label>
        <input className="lp-input" name="invoiceNumber" placeholder="INV-2026-001" />
      </div>
      <div>
        <label className="lp-label">Status</label>
        <select className="lp-select" name="status" defaultValue="sent">
          <option value="draft">draft</option>
          <option value="sent">sent</option>
        </select>
      </div>
      <div>
        <label className="lp-label">Issue date</label>
        <input className="lp-input" name="issueDate" type="date" />
      </div>
      <div>
        <label className="lp-label">Due date</label>
        <input className="lp-input" name="dueDate" type="date" />
      </div>
      <div>
        <label className="lp-label">Subtotal (S$)</label>
        <input className="lp-input" name="subtotal" type="number" step="0.01" required />
      </div>
      <div>
        <label className="lp-label">GST (S$)</label>
        <input className="lp-input" name="gstAmount" type="number" step="0.01" defaultValue="0" />
      </div>
      {error && <p className="col-span-full text-[13px]" style={{ color: "var(--state-quarantined)" }}>{error}</p>}
      <div className="col-span-full flex gap-2">
        <button className="lp-btn lp-btn-primary" disabled={busy}>{busy ? "Creating…" : "Create invoice"}</button>
        <button type="button" className="lp-btn lp-btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
