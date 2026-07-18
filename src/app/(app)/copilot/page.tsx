import { requireBusiness } from "@/lib/session";
import { db } from "@/lib/db";
import { CopilotChat } from "@/components/CopilotChat";

export default async function CopilotPage() {
  const { business } = await requireBusiness();
  const rows = await db.copilotMessage.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "asc" },
    take: 40,
  });
  const history = rows.map((r) => ({
    role: r.role as "user" | "assistant",
    content: r.content,
    citations: r.citations ? JSON.parse(r.citations) : undefined,
  }));

  return (
    <div className="space-y-4">
      <header>
        <p className="lp-eyebrow mb-1">Answers cite source records · nothing acts without approval</p>
        <h1 className="lp-display text-[34px]">Copilot</h1>
      </header>
      <CopilotChat history={history} />
    </div>
  );
}
