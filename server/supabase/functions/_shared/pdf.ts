// Splits a PDF menu into smaller PDFs so its pages can be read at the same time (read-menu, fast reading).
import { PDFDocument } from "npm:pdf-lib@1.17.1";

const decodeBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
function encodeBase64(bytes: Uint8Array) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

export type PdfPart = { data: string; from: number; to: number; total: number };

/**
 * One part per page, or pages grouped into at most `maxParts` parts. Null when the PDF can't be
 * opened (encrypted, damaged): then the menu is read the old way, in one go.
 */
export async function pdfParts(b64: string, maxParts: number): Promise<PdfPart[] | null> {
  try {
    const source = await PDFDocument.load(decodeBase64(b64), { ignoreEncryption: false });
    const total = source.getPageCount();
    if (total < 2) return null;
    const per = Math.ceil(total / maxParts);
    const parts: PdfPart[] = [];
    for (let start = 0; start < total; start += per) {
      const end = Math.min(start + per, total);
      const doc = await PDFDocument.create();
      const pages = await doc.copyPages(source, Array.from({ length: end - start }, (_, i) => start + i));
      pages.forEach((p) => doc.addPage(p));
      parts.push({ data: encodeBase64(await doc.save()), from: start + 1, to: end, total });
    }
    return parts;
  } catch (e) {
    console.error("could not split the pdf; reading it in one go", e instanceof Error ? e.message : String(e));
    return null;
  }
}
