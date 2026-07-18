"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MatchActions({ reconciliationId }: { reconciliationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function act(action: "approve" | "reject") {
    setBusy(true);
    await fetch(`/api/reconciliation/${reconciliationId}/${action}`, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  return (
    <span className="inline-flex gap-1.5">
      <button className="lp-btn lp-btn-sm lp-btn-primary" disabled={busy} onClick={() => act("approve")}>Approve</button>
      <button className="lp-btn lp-btn-sm lp-btn-danger" disabled={busy} onClick={() => act("reject")}>Reject</button>
    </span>
  );
}

export function SuggestMatchesButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    const res = await fetch("/api/reconciliation/suggest", { method: "POST" });
    const data = await res.json();
    setBusy(false);
    setMsg(res.ok ? `${data.created} new match${data.created === 1 ? "" : "es"} suggested.` : data.error);
    router.refresh();
  }

  return (
    <span className="inline-flex items-center gap-3">
      <button className="lp-btn lp-btn-secondary" disabled={busy} onClick={run}>
        {busy ? "Matching…" : "Suggest matches"}
      </button>
      {msg && <span className="text-[13px]" style={{ color: "var(--ink-2)" }}>{msg}</span>}
    </span>
  );
}
