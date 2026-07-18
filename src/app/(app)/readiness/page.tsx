import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { computeReadiness } from "@/lib/agents/readiness";

export default async function ReadinessPage() {
  const { business } = await requireBusiness();
  const invoices = await db.invoice.findMany({
    where: { businessId: business.id, status: { not: "cancelled" } },
    orderBy: { createdAt: "desc" },
  });
  const readiness = computeReadiness(business, invoices);
  const tone = readiness.score >= 80 ? "var(--state-trusted)" : readiness.score >= 50 ? "var(--state-contested)" : "var(--state-quarantined)";

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="lp-eyebrow mb-1">InvoiceNow / GST record readiness · not an official compliance check</p>
          <h1 className="lp-display text-[34px]">Readiness</h1>
        </div>
        <div className="flex gap-2">
          <a href="/api/readiness/export?format=json" className="lp-btn lp-btn-secondary">Export JSON</a>
          <a href="/api/readiness/export?format=csv" className="lp-btn lp-btn-secondary">Export CSV</a>
        </div>
      </header>

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="lp-card p-5 text-center">
          <p className="lp-eyebrow mb-2">Readiness score</p>
          <p className="lp-mono text-[52px] leading-none" style={{ color: tone }}>{readiness.score}</p>
          <p className="text-[12.5px] mt-2" style={{ color: "var(--ink-3)" }}>
            50% business profile · 50% invoice field completeness
          </p>
        </div>

        <section className="lp-card-flat p-4 lg:col-span-2">
          <p className="lp-eyebrow mb-3">Business profile checks</p>
          <ul className="space-y-1.5">
            {readiness.businessChecks.map((c) => (
              <li key={c.label} className="flex items-start gap-2 text-[13.5px]">
                <span className="lp-mono mt-0.5" style={{ color: c.ok ? "var(--state-trusted)" : "var(--state-quarantined)" }}>
                  {c.ok ? "+" : "−"}
                </span>
                <span>
                  {c.label}
                  {!c.ok && c.detail && <span className="block text-[12.5px]" style={{ color: "var(--ink-3)" }}>{c.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {business.gstRegistered && (
        <div className="lp-card-flat p-4 border-l-2" style={{ borderLeftColor: "var(--state-contested)" }}>
          <p className="text-[13.5px]">
            You are GST registered. LedgerPilot prepares records for review only —
            GST returns must be reviewed by your accountant and filed through official
            channels. Nothing here is submitted to IRAS.
          </p>
        </div>
      )}

      <section className="lp-card-flat overflow-x-auto">
        <table className="lp-table">
          <thead><tr><th>Invoice</th><th>Customer</th><th>Missing fields</th><th>Warnings</th><th>Ready</th></tr></thead>
          <tbody>
            {readiness.invoices.length === 0 && (
              <tr><td colSpan={5} className="text-center py-8" style={{ color: "var(--ink-3)" }}>No invoices to check yet.</td></tr>
            )}
            {readiness.invoices.map((r) => {
              const ready = r.missing.length === 0 && r.warnings.length === 0;
              return (
                <tr key={r.invoiceId}>
                  <td className="lp-mono">{r.invoiceNumber ?? r.invoiceId.slice(-6)}</td>
                  <td>{r.customerName}</td>
                  <td className="lp-mono" style={{ color: r.missing.length ? "var(--state-contested)" : "var(--ink-4)" }}>
                    {r.missing.join(", ") || "—"}
                  </td>
                  <td className="text-[12.5px]" style={{ color: "var(--ink-2)" }}>{r.warnings.join(" ") || "—"}</td>
                  <td>
                    <span className={`lp-chip ${ready ? "lp-chip-trusted" : "lp-chip-contested"}`}>
                      {ready ? "ready" : "incomplete"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
