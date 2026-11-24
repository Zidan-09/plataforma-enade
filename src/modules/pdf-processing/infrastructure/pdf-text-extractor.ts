import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { validatePageCount } from "../domain/pdf-validation";
import { PdfExtractionError, PDF_EXTRACTION_ERROR_CODES } from "../domain/extraction-errors";
import type { ParsedPage } from "../domain/question-parser";

const IMAGE_OPS = new Set<number>([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintImageMaskXObject,
  OPS.paintImageXObjectRepeat,
  OPS.beginInlineImage,
]);

export type ExtractedPdf = {
  pageCount: number;
  pages: ParsedPage[];
};

/**
 * ADR-004: pdfjs-dist para páginas com texto. Roda em Node sem canvas
 * (só extração textual + detecção de operadores de imagem).
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<ExtractedPdf> {
  let loadingTask: { promise: Promise<PdfDocumentLike>; destroy: () => Promise<void> };
  try {
    loadingTask = getDocument({
      data: bytes,
      verbosity: 0,
    }) as unknown as typeof loadingTask;
  } catch {
    throw new PdfExtractionError(
      PDF_EXTRACTION_ERROR_CODES.CORRUPTED,
      "não foi possível abrir o PDF",
    );
  }

  try {
    let pdf: PdfDocumentLike;
    try {
      pdf = await loadingTask.promise;
    } catch {
      throw new PdfExtractionError(
        PDF_EXTRACTION_ERROR_CODES.CORRUPTED,
        "não foi possível abrir o PDF",
      );
    }
    validatePageCount(pdf.numPages);

    const pages: ParsedPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const [textContent, opList] = await Promise.all([
        page.getTextContent(),
        page.getOperatorList(),
      ]);
      pages.push({
        pageNumber: n,
        text: joinTextItems(textContent.items),
        hasImage: opList.fnArray.some((fn: number) => IMAGE_OPS.has(fn)),
      });
      await page.cleanup();
    }
    return { pageCount: pdf.numPages, pages };
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

type TextItem = { str: string; hasEOL?: boolean };
type TextContent = { items: TextItem[] };
type PdfPageLike = {
  getTextContent: () => Promise<TextContent>;
  getOperatorList: () => Promise<{ fnArray: number[] }>;
  cleanup: () => Promise<void>;
};
type PdfDocumentLike = {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
};

function joinTextItems(items: TextItem[]): string {
  let out = "";
  for (const item of items) {
    out += item.str;
    out += item.hasEOL ? "\n" : " ";
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
