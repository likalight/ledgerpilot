"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function BillCategoryEditor({ billId, category }: { billId: string; category: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(category ?? "");
  const [editing, setEditing] = useState(false);

  async function save() {
    setEditing(false);
    await fetch(`/api/bills/${billId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ category: value || null }),
    });
    router.refresh();
  }

  if (!editing) {
    return (
      <button className="underline decoration-dotted text-left cursor-pointer" onClick={() => setEditing(true)}>
        {value || <span style={{ color: "var(--ink-4)" }}>set category</span>}
      </button>
    );
  }
  return (
    <input
      className="lp-input !py-1 text-[13px]"
      value={value}
      autoFocus
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && save()}
    />
  );
}

export function BillPaidToggle({ billId, paymentStatus }: { billId: string; paymentStatus: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    await fetch(`/api/bills/${billId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paymentStatus: paymentStatus === "paid" ? "unpaid" : "paid" }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <button className="lp-btn lp-btn-sm lp-btn-secondary" disabled={busy} onClick={toggle}>
      {paymentStatus === "paid" ? "Mark unpaid" : "Mark paid"}
    </button>
  );
}
