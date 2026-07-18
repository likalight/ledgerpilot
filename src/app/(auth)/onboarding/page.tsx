import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { BusinessForm } from "@/components/BusinessForm";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="lp-card p-6 w-full">
      <p className="lp-eyebrow mb-1">Step 1 of 1 · Business profile</p>
      <h1 className="lp-display text-[26px] mb-2">Set up your business</h1>
      <p className="text-[13.5px] mb-5" style={{ color: "var(--ink-2)" }}>
        LedgerPilot starts in <strong>Suggest Mode</strong>: AI extracts, categorises and
        drafts — you approve everything before it becomes a record. Every action is
        written to the audit log.
      </p>
      <BusinessForm mode="create" />
    </div>
  );
}
