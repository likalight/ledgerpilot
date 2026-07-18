"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

export function UploadButton({ endpoint, label, accept }: { endpoint: string; label: string; accept: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(endpoint, { method: "POST", body: fd });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error ?? "Upload failed.");
    } else if (data.created !== undefined) {
      setMsg(`Imported ${data.created} transactions${data.suggested ? `, ${data.suggested} matches suggested` : ""}.`);
    }
    e.target.value = "";
    router.refresh();
  }

  return (
    <span className="inline-flex items-center gap-3">
      <button className="lp-btn lp-btn-primary" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Upload size={15} strokeWidth={1.75} />
        {busy ? "Uploading…" : label}
      </button>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={onFile} />
      {msg && <span className="text-[13px]" style={{ color: "var(--ink-2)" }}>{msg}</span>}
    </span>
  );
}
