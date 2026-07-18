// Local file storage abstraction.
// TODO(production): swap for Supabase Storage / S3 behind the same interface.
import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";

// On Vercel the filesystem is read-only except /tmp; uploaded files there are
// ephemeral (extracted text is persisted in the DB, so processing still works).
const UPLOAD_DIR = process.env.VERCEL
  ? "/tmp/ledgerpilot-uploads"
  : path.join(process.cwd(), "uploads");

export async function saveUpload(fileName: string, data: Buffer) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const safe = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const full = path.join(UPLOAD_DIR, safe);
  await writeFile(full, data);
  return { storedName: safe };
}

export async function readUpload(storedName: string) {
  // Prevent path traversal
  const safe = path.basename(storedName);
  return readFile(path.join(UPLOAD_DIR, safe));
}
