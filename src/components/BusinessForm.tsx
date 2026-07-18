"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type BusinessValues = {
  id?: string;
  name?: string;
  uen?: string | null;
  gstRegistered?: boolean;
  gstRegistrationNumber?: string | null;
  peppolId?: string | null;
  businessType?: string | null;
  industry?: string | null;
  baseCurrency?: string;
  fiscalYearStartMonth?: number;
  manualCashBalance?: number | null;
};

export function BusinessForm({ initial, mode }: { initial?: BusinessValues; mode: "create" | "edit" }) {
  const router = useRouter();
  const [gst, setGst] = useState(initial?.gstRegistered ?? false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const fd = new FormData(e.currentTarget);
    const body = {
      name: fd.get("name") as string,
      uen: (fd.get("uen") as string) || undefined,
      gstRegistered: gst,
      gstRegistrationNumber: (fd.get("gstRegistrationNumber") as string) || undefined,
      peppolId: (fd.get("peppolId") as string) || undefined,
      businessType: (fd.get("businessType") as string) || undefined,
      industry: (fd.get("industry") as string) || undefined,
      baseCurrency: (fd.get("baseCurrency") as string) || "SGD",
      fiscalYearStartMonth: Number(fd.get("fiscalYearStartMonth") || 1),
      manualCashBalance: fd.get("manualCashBalance") ? Number(fd.get("manualCashBalance")) : undefined,
    };
    const res = await fetch(mode === "create" ? "/api/business" : `/api/business/${initial?.id}`, {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save.");
      return;
    }
    if (mode === "create") {
      router.push("/dashboard");
      router.refresh();
    } else {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="lp-label">Business name</label>
          <input className="lp-input" name="name" required defaultValue={initial?.name ?? ""} placeholder="Acme Studio Pte Ltd" />
        </div>
        <div>
          <label className="lp-label">UEN</label>
          <input className="lp-input" name="uen" defaultValue={initial?.uen ?? ""} placeholder="202412345A" />
        </div>
        <div>
          <label className="lp-label">Industry</label>
          <input className="lp-input" name="industry" defaultValue={initial?.industry ?? ""} placeholder="Design consultancy" />
        </div>
        <div>
          <label className="lp-label">Business type</label>
          <select className="lp-select" name="businessType" defaultValue={initial?.businessType ?? ""}>
            <option value="">Select…</option>
            <option>Sole proprietor</option>
            <option>Private limited (Pte Ltd)</option>
            <option>Partnership / LLP</option>
            <option>Other</option>
          </select>
        </div>
        <div>
          <label className="lp-label">Base currency</label>
          <input className="lp-input" name="baseCurrency" defaultValue={initial?.baseCurrency ?? "SGD"} />
        </div>
        <div>
          <label className="lp-label">Fiscal year start month</label>
          <select className="lp-select" name="fiscalYearStartMonth" defaultValue={initial?.fiscalYearStartMonth ?? 1}>
            {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lp-label">Cash balance (manual, S$)</label>
          <input className="lp-input" name="manualCashBalance" type="number" step="0.01" defaultValue={initial?.manualCashBalance ?? ""} placeholder="e.g. 25000" />
        </div>
        <div className="sm:col-span-2 flex items-center gap-3 pt-1">
          <input id="gst" type="checkbox" checked={gst} onChange={(e) => setGst(e.target.checked)} className="h-4 w-4 accent-[#2C5A4E]" />
          <label htmlFor="gst" className="text-[14px]">This business is GST registered</label>
        </div>
        {gst && (
          <div>
            <label className="lp-label">GST registration number</label>
            <input className="lp-input" name="gstRegistrationNumber" defaultValue={initial?.gstRegistrationNumber ?? ""} placeholder="M9-0000000-0" />
          </div>
        )}
        <div>
          <label className="lp-label">Peppol ID (for InvoiceNow)</label>
          <input className="lp-input" name="peppolId" defaultValue={initial?.peppolId ?? ""} placeholder="0195:SGUEN202412345A" />
        </div>
      </div>
      {error && <p className="text-[13px]" style={{ color: "var(--state-quarantined)" }}>{error}</p>}
      {saved && <p className="text-[13px]" style={{ color: "var(--state-trusted)" }}>Saved.</p>}
      <button className="lp-btn lp-btn-primary" disabled={busy}>
        {busy ? "Saving…" : mode === "create" ? "Create business" : "Save changes"}
      </button>
    </form>
  );
}
