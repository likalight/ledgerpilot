import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { answerQuestion } from "@/lib/agents/copilot";

const Body = z.object({ question: z.string().min(1).max(500) });

export async function POST(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Please type a question." }, { status: 400 });

  const business = await db.business.findUniqueOrThrow({ where: { id: auth.businessId } });
  await db.copilotMessage.create({
    data: { businessId: auth.businessId, role: "user", content: parsed.data.question },
  });

  const result = await answerQuestion(business, parsed.data.question);

  await db.copilotMessage.create({
    data: {
      businessId: auth.businessId,
      role: "assistant",
      content: result.answer,
      citations: JSON.stringify(result.citations),
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "ai",
    action: "copilot_answer_generated",
    entityType: "copilot_message",
    after: { question: parsed.data.question, citations: result.citations.length },
  });
  return NextResponse.json(result);
}
