// LedgerPilot mark in the Retia idiom: an ink ring (the approval boundary)
// with a solid core and one routed access point.
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
      <circle cx="21" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}
