import { requireBusiness } from "@/lib/session";
import { Sidebar } from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { business } = await requireBusiness();
  return (
    <div className="flex min-h-screen">
      <Sidebar businessName={business.name} />
      <main className="flex-1 lp-grid-bg min-w-0">
        <div className="max-w-[1100px] mx-auto p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
