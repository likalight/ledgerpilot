import { requireBusiness } from "@/lib/session";
import { BusinessForm } from "@/components/BusinessForm";

export default async function BusinessSettingsPage() {
  const { business } = await requireBusiness();
  return (
    <div className="space-y-5 max-w-[720px]">
      <header>
        <p className="lp-eyebrow mb-1">Workspace settings</p>
        <h1 className="lp-display text-[34px]">Business profile</h1>
      </header>
      <div className="lp-card p-5">
        <BusinessForm
          mode="edit"
          initial={{
            id: business.id,
            name: business.name,
            uen: business.uen,
            gstRegistered: business.gstRegistered,
            gstRegistrationNumber: business.gstRegistrationNumber,
            peppolId: business.peppolId,
            businessType: business.businessType,
            industry: business.industry,
            baseCurrency: business.baseCurrency,
            fiscalYearStartMonth: business.fiscalYearStartMonth,
            manualCashBalance: business.manualCashBalance,
          }}
        />
      </div>
    </div>
  );
}
