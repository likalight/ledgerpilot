"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ReminderDraft = { id: string; subject: string | null; body: string; tone: string };

export function InvoiceActions({ invoiceId, status }: { invoiceId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [tone, setTone] = useState<"polite" | "firm" | "final">("polite");
  const [draft, setDraft] = useState<ReminderDraft | null>(null);
  const [copied, setCopied] = useState(false);

  async function markPaid() {
    setBusy(true);
    await fetch(`/api/invoices/${invoiceId}/mark-paid`, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  async function draftReminder() {
    setBusy(true);
    const res = await fetch(`/api/invoices/${invoiceId}/draft-reminder`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tone }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) setDraft(data.reminder);
    router.refresh();
  }

  async function markSent() {
    if (!draft) return;
    await fetch(`/api/reminders/${draft.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "sent" }),
    });
    setDraft(null);
    router.refresh();
  }

  const open = status !== "paid" && status !== "cancelled" && status !== "draft";

  return (
    <div className="flex gap-1.5 justify-end items-center flex-wrap">
      {open && (
        <>
          <select className="lp-select !w-auto !py-1 text-[12px]" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
            <option value="polite">polite</option>
            <option value="firm">firm</option>
            <option value="final">final</option>
          </select>
          <button className="lp-btn lp-btn-sm lp-btn-secondary" disabled={busy} onClick={draftReminder}>
            Draft reminder
          </button>
        </>
      )}
      {status !== "paid" && status !== "cancelled" && (
        <button className="lp-btn lp-btn-sm lp-btn-primary" disabled={busy} onClick={markPaid}>
          Mark paid
        </button>
      )}

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(23,19,13,.42)" }} onClick={() => setDraft(null)}>
          <div className="lp-card p-5 w-full max-w-[560px] text-left" style={{ boxShadow: "var(--shadow-raised)" }} onClick={(e) => e.stopPropagation()}>
            <p className="lp-eyebrow mb-1">Reminder draft · {draft.tone} · not sent</p>
            <p className="font-medium text-[15px] mb-2">{draft.subject}</p>
            <pre className="whitespace-pre-wrap text-[13.5px] p-3 rounded-[2px] max-h-[300px] overflow-y-auto" style={{ background: "var(--paper-2)", fontFamily: "var(--font-sans)" }}>
              {draft.body}
            </pre>
            <div className="flex gap-2 mt-4">
              <button className="lp-btn lp-btn-secondary" onClick={async () => {
                await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`);
                setCopied(true);
              }}>
                {copied ? "Copied" : "Copy text"}
              </button>
              <button className="lp-btn lp-btn-primary" onClick={markSent}>I sent it — mark as sent</button>
              <button className="lp-btn lp-btn-secondary" onClick={() => setDraft(null)}>Close</button>
            </div>
            <p className="text-[12px] mt-3" style={{ color: "var(--ink-3)" }}>
              LedgerPilot never sends reminders automatically. Copy this into your email
              or WhatsApp, then mark it as sent for the audit trail.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
