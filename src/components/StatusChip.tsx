// Maps LedgerPilot record statuses onto the Retia memory-state chip ramp.
const MAP: Record<string, string> = {
  // documents
  uploaded: "stale",
  processing: "candidate",
  extracted: "candidate",
  needs_review: "contested",
  approved: "trusted",
  rejected: "restricted",
  // invoices
  draft: "stale",
  sent: "candidate",
  viewed: "candidate",
  paid: "trusted",
  overdue: "quarantined",
  cancelled: "restricted",
  // bills / matches
  unpaid: "contested",
  unmatched: "stale",
  suggested: "contested",
  matched: "trusted",
  // misc
  ai: "candidate",
  user: "trusted",
  system: "stale",
};

export function StatusChip({ status }: { status: string }) {
  const tone = MAP[status] ?? "stale";
  return <span className={`lp-chip lp-chip-${tone}`}>{status.replace(/_/g, " ")}</span>;
}
