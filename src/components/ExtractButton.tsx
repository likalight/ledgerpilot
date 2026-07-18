"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";

export function ExtractButton({ documentId, small }: { documentId: string; small?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function extract() {
    setBusy(true);
    await fetch(`/api/documents/${documentId}/extract`, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  return (
    <button className={`lp-btn lp-btn-secondary ${small ? "lp-btn-sm" : ""}`} disabled={busy} onClick={extract}>
      <Sparkles size={14} strokeWidth={1.75} />
      {busy ? "Extracting…" : "Extract"}
    </button>
  );
}
