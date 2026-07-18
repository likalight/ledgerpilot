import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAuth } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { saveUpload } from "@/lib/files";
import { extractText } from "@/lib/extract-text";

const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "text/csv", "application/vnd.ms-excel", "text/plain"];

export async function POST(req: Request) {
  const auth = await apiAuth();
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file provided." }, { status: 400 });
  if (!ALLOWED.includes(file.type) && !/\.(pdf|png|jpe?g|csv|txt)$/i.test(file.name)) {
    return NextResponse.json({ error: "Only PDF, PNG, JPG and CSV files are supported." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { storedName } = await saveUpload(file.name, buffer);
  const text = await extractText(buffer, file.type, file.name);

  const doc = await db.document.create({
    data: {
      businessId: auth.businessId,
      fileName: file.name,
      fileUrl: storedName,
      mimeType: file.type || "application/octet-stream",
      fileSize: buffer.length,
      status: "uploaded",
      extractedText: text.slice(0, 100_000),
    },
  });
  await logAudit({
    businessId: auth.businessId,
    actorType: "user",
    actorId: auth.userId,
    action: "document_uploaded",
    entityType: "document",
    entityId: doc.id,
    after: { fileName: file.name, size: buffer.length },
  });
  return NextResponse.json({ ok: true, id: doc.id });
}
