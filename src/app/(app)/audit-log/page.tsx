import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { StatusChip } from "@/components/StatusChip";

function diffPreview(beforeJson: string | null, afterJson: string | null) {
  if (!beforeJson && !afterJson) return null;
  try {
    const before = beforeJson ? JSON.parse(beforeJson) : null;
    const after = afterJson ? JSON.parse(afterJson) : null;
    if (before && after && typeof before === "object" && typeof after === "object") {
      const changed = Object.keys(after).filter(
        (k) => k in before && JSON.stringify(before[k]) !== JSON.stringify(after[k])
      );
      if (changed.length) {
        return changed.slice(0, 4).map((k) => `${k}: ${JSON.stringify(before[k])} → ${JSON.stringify(after[k])}`).join(" · ");
      }
    }
    if (after && typeof after === "object") {
      return Object.entries(after).slice(0, 4).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(" · ");
    }
  } catch { /* unparseable payloads are simply not previewed */ }
  return null;
}

export default async function AuditLogPage() {
  const { business } = await requireBusiness();
  const logs = await db.auditLog.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-5">
      <header>
        <p className="lp-eyebrow mb-1">Every AI suggestion and every approval, on the record</p>
        <h1 className="lp-display text-[34px]">Audit log</h1>
      </header>

      <div className="lp-card-flat">
        <ol>
          {logs.length === 0 && (
            <li className="p-8 text-center text-[13.5px]" style={{ color: "var(--ink-3)" }}>No activity yet.</li>
          )}
          {logs.map((log) => {
            const diff = diffPreview(log.beforeJson, log.afterJson);
            return (
              <li key={log.id} className="px-4 py-3 border-b flex gap-4 items-start" style={{ borderColor: "var(--line-2)" }}>
                <span className="lp-mono shrink-0 w-[130px]" style={{ color: "var(--ink-4)" }}>
                  {log.createdAt.toLocaleDateString("en-SG", { day: "2-digit", month: "short" })}{" "}
                  {log.createdAt.toLocaleTimeString("en-SG", { hour12: false })}
                </span>
                <StatusChip status={log.actorType} />
                <div className="min-w-0">
                  <p className="text-[13.5px]">
                    <span className="lp-mono font-medium">{log.action}</span>
                    <span style={{ color: "var(--ink-3)" }}> · {log.entityType}{log.entityId ? ` ${log.entityId.slice(-6)}` : ""}</span>
                  </p>
                  {log.reason && <p className="text-[12.5px]" style={{ color: "var(--ink-2)" }}>{log.reason}</p>}
                  {diff && <p className="lp-mono mt-0.5 truncate" style={{ color: "var(--ink-4)" }}>{diff}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
