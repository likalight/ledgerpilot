import { NextResponse } from "next/server";
import Papa from "papaparse";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { suggestReconciliations } from "@/lib/agents/reconcile";

// Expected columns: date, description, amount, currency, transaction_type, reference
export async function POST(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No CSV file provided." }, { status: 400 });

  const text = Buffer.from(await file.arrayBuffer()).toString("utf8");
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  if (!parsed.data.length) return NextResponse.json({ error: "The CSV appears to be empty." }, { status: 400 });

  let created = 0;
  const errors: string[] = [];
  for (const [i, row] of parsed.data.entries()) {
    const date = new Date(row.date ?? row.Date ?? "");
    const amount = parseFloat((row.amount ?? row.Amount ?? "").replace(/[^0-9.-]/g, ""));
    const description = (row.description ?? row.Description ?? "").trim();
    if (Number.isNaN(date.getTime()) || Number.isNaN(amount) || !description) {
      errors.push(`Row ${i + 2}: needs valid date, description and amount.`);
      continue;
    }
    await db.bankTransaction.create({
      data: {
        businessId: auth.businessId,
        date,
        description,
        amount,
        currency: row.currency || "SGD",
        type: row.transaction_type || (amount >= 0 ? "credit" : "debit"),
        reference: row.reference || null,
      },
    });
    created++;
  }

  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "bank_csv_imported",
    entityType: "bank_transaction",
    after: { fileName: file.name, created, skipped: errors.length },
  });
  const suggested = await suggestReconciliations(auth.businessId);
  return NextResponse.json({ ok: true, created, suggested, errors: errors.slice(0, 5) });
}
