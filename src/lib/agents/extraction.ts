// Extraction Agent — turns raw document text into the PRD extraction schema.
// Real AI when ANTHROPIC_API_KEY is set; deterministic heuristic mock otherwise.

import { aiComplete, parseJsonBlock } from "../ai/provider";
import { categorise } from "./categorise";
import { round2 } from "../money";

export type LineItem = {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  gst_amount: number;
  category_suggestion: string;
};

export type ExtractionResult = {
  document_type: "sales_invoice" | "supplier_bill" | "receipt" | "bank_statement" | "unknown";
  counterparty_name: string;
  counterparty_uen: string | null;
  invoice_number: string | null;
  issue_date: string | null;
  due_date: string | null;
  currency: string;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
  gst_treatment: "standard_rated" | "zero_rated" | "exempt" | "out_of_scope" | "unknown";
  line_items: LineItem[];
  confidence: number;
  missing_fields: string[];
  warnings: string[];
};

const EXTRACTION_SYSTEM = `You are LedgerPilot's finance document extraction agent.

Extract structured accounting data from the provided document text.

Rules:
1. Do not invent missing fields.
2. Use null when information is not visible.
3. Return valid JSON only.
4. Include a confidence score between 0 and 1.
5. Flag missing mandatory fields.
6. Flag possible GST issues.
7. Preserve original values where possible.
8. If totals do not reconcile, add a warning.

Return JSON matching this schema exactly:
{"document_type":"sales_invoice | supplier_bill | receipt | bank_statement | unknown","counterparty_name":"string","counterparty_uen":"string | null","invoice_number":"string | null","issue_date":"YYYY-MM-DD | null","due_date":"YYYY-MM-DD | null","currency":"SGD","subtotal":0,"gst_amount":0,"total_amount":0,"gst_treatment":"standard_rated | zero_rated | exempt | out_of_scope | unknown","line_items":[{"description":"string","quantity":1,"unit_price":0,"amount":0,"gst_amount":0,"category_suggestion":"string"}],"confidence":0.0,"missing_fields":["string"],"warnings":["string"]}`;

export async function runExtraction(
  text: string,
  fileName: string
): Promise<{ result: ExtractionResult; engine: "anthropic" | "mock" }> {
  const raw = await aiComplete(EXTRACTION_SYSTEM, `Document file name: ${fileName}\n\nDocument text:\n${text.slice(0, 12000)}`);
  if (raw) {
    const parsed = parseJsonBlock<ExtractionResult>(raw);
    if (parsed) return { result: finalise(parsed), engine: "anthropic" };
  }
  return { result: mockExtraction(text, fileName), engine: "mock" };
}

/** Validate totals, fill missing_fields/warnings consistently. */
function finalise(r: ExtractionResult): ExtractionResult {
  r.missing_fields = r.missing_fields ?? [];
  r.warnings = r.warnings ?? [];
  r.line_items = r.line_items ?? [];
  const required: (keyof ExtractionResult)[] = ["counterparty_name", "invoice_number", "issue_date", "total_amount"];
  for (const f of required) {
    if ((r[f] == null || r[f] === "" || r[f] === 0) && !r.missing_fields.includes(f)) r.missing_fields.push(f);
  }
  const sum = round2((r.subtotal ?? 0) + (r.gst_amount ?? 0));
  if (r.total_amount && sum && Math.abs(sum - r.total_amount) > 0.02) {
    const w = `Totals do not reconcile: subtotal + GST = ${sum.toFixed(2)} but total is ${r.total_amount.toFixed(2)}.`;
    if (!r.warnings.includes(w)) r.warnings.push(w);
  }
  if (r.gst_amount > 0 && r.gst_treatment === "unknown") {
    r.warnings.push("GST amount present but GST treatment is unknown — review before filing.");
  }
  return r;
}

// ---------- Mock extraction (offline demo mode) ----------

function mockExtraction(text: string, fileName: string): ExtractionResult {
  const hay = `${fileName}\n${text}`.toLowerCase();

  const isReceipt = /receipt|paid|payment received/.test(hay);
  const isBill = /bill to us|supplier|vendor|due to/.test(hay);
  const isInvoice = /invoice|inv[-# ]/.test(hay);
  const document_type: ExtractionResult["document_type"] = isReceipt
    ? "receipt"
    : isInvoice && !isBill
      ? "sales_invoice"
      : isBill
        ? "supplier_bill"
        : isInvoice
          ? "supplier_bill"
          : "unknown";

  // Amounts: pick the largest money-looking number as total.
  const amounts = [...text.matchAll(/(?:S?\$|SGD)\s?([\d,]+(?:\.\d{2})?)/gi)]
    .map((m) => parseFloat(m[1].replace(/,/g, "")))
    .filter((n) => !Number.isNaN(n));
  const total_amount = amounts.length ? Math.max(...amounts) : 0;

  // GST: explicit "GST ... $x" line, else assume 9% inclusive if "gst" appears.
  const gstMatch = text.match(/gst[^\n$]*(?:S?\$|SGD)?\s?([\d,]+(?:\.\d{2})?)/i);
  let gst_amount = gstMatch ? parseFloat(gstMatch[1].replace(/,/g, "")) : 0;
  if (gst_amount > total_amount) gst_amount = 0; // matched the wrong number
  const hasGst = /gst/i.test(text);
  if (!gst_amount && hasGst && total_amount) gst_amount = round2(total_amount - total_amount / 1.09);
  const subtotal = round2(total_amount - gst_amount);

  const invMatch = text.match(/(?:invoice|inv|bill|ref(?:erence)?)[\s#:.no]*([A-Z]{0,4}[-/]?\d{3,})/i);
  const uenMatch = text.match(/\b(\d{8,9}[A-Z]|T\d{2}[A-Z]{2}\d{4}[A-Z])\b/);
  const dates = [...text.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map((m) => m[1]);

  // Counterparty: first non-empty line that isn't a keyword line.
  const counterparty =
    text
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l.length > 2 && !/invoice|receipt|bill|date|total|gst|amount|s\$|sgd/i.test(l)) ??
    "Unknown counterparty";

  const cat = categorise(text);
  const result: ExtractionResult = {
    document_type,
    counterparty_name: counterparty.slice(0, 80),
    counterparty_uen: uenMatch?.[1] ?? null,
    invoice_number: invMatch?.[1] ?? null,
    issue_date: dates[0] ?? null,
    due_date: dates[1] ?? null,
    currency: "SGD",
    subtotal,
    gst_amount,
    total_amount,
    gst_treatment: hasGst ? "standard_rated" : "unknown",
    line_items: total_amount
      ? [{ description: counterparty.slice(0, 60), quantity: 1, unit_price: subtotal, amount: subtotal, gst_amount, category_suggestion: cat.category }]
      : [],
    confidence: total_amount ? 0.62 : 0.3,
    missing_fields: [],
    warnings: ["Extracted by offline mock engine — verify all fields before approving."],
  };
  return finalise(result);
}
