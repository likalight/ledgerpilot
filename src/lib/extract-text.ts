// Text extraction from uploaded files.
// PDFs: pdf-parse (v2). Images: placeholder OCR for MVP (TODO(production):
// wire a real OCR provider). CSV/plain text: passthrough.

export async function extractText(buffer: Buffer, mimeType: string, fileName: string): Promise<string> {
  if (mimeType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      const result = await parser.getText();
      await parser.destroy?.();
      return result.text ?? "";
    } catch (err) {
      return `[PDF text extraction failed: ${err instanceof Error ? err.message : "unknown error"}]`;
    }
  }
  if (mimeType.startsWith("image/")) {
    // TODO(production): real OCR. For MVP the user reviews/edits fields manually.
    return `[Image uploaded: ${fileName}. OCR is not available in the MVP — please fill in the fields manually during review.]`;
  }
  return buffer.toString("utf8");
}
