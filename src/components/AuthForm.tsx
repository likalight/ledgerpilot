"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Something went wrong.");
      return;
    }
    router.push(mode === "signup" || !data.hasBusiness ? "/onboarding" : "/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode === "signup" && (
        <div>
          <label className="lp-label" htmlFor="name">Your name</label>
          <input className="lp-input" id="name" name="name" placeholder="Jia Wei" />
        </div>
      )}
      <div>
        <label className="lp-label" htmlFor="email">Email</label>
        <input className="lp-input" id="email" name="email" type="email" required placeholder="you@business.sg" />
      </div>
      <div>
        <label className="lp-label" htmlFor="password">Password</label>
        <input className="lp-input" id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} placeholder={mode === "signup" ? "At least 8 characters" : ""} />
      </div>
      {error && <p className="text-[13px]" style={{ color: "var(--state-quarantined)" }}>{error}</p>}
      <button className="lp-btn lp-btn-primary w-full justify-center" disabled={busy}>
        {busy ? "Working…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
