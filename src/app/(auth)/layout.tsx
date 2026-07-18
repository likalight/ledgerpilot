import { Mark } from "@/components/Mark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lp-grid-bg flex items-center justify-center p-6">
      <div className="w-full max-w-[400px]">
        <div className="flex items-center gap-2 mb-8" style={{ color: "var(--ink-0)" }}>
          <Mark size={24} />
          <span className="lp-display text-[28px]">LedgerPilot</span>
        </div>
        {children}
        <p className="mt-8 text-[12.5px]" style={{ color: "var(--ink-3)" }}>
          Upload your finance documents, approve what matters, and ask LedgerPilot
          what needs attention. Nothing is filed or sent without your approval.
        </p>
      </div>
    </div>
  );
}
