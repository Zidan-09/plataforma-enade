import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { validatePageCount } from "../domain/pdf-validation";
import { PdfExtractionError, PDF_EXTRACTION_ERROR_CODES } from "../domain/extraction-errors";
import type { ImageBox, ParsedPage, TextLine } from "../domain/question-parser";

const IMAGE_OPS = new Set<number>([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintImageMaskXObject,
  OPS.paintImageXObjectRepeat,
]);

export type ExtractedPdf = {
  pageCount: number;
  pages: ParsedPage[];
};

/**
 * ADR-004: pdfjs-dist para páginas com texto. Roda em Node sem canvas
 * (só extração textual + detecção de operadores de imagem).
 *
 * ADR-008: além do booleano hasImage, coleta caixas de exibição das
 * imagens (unit square da imagem × CTM no momento do paint, em pontos)
 * e a posição Y de cada linha de texto, para atribuir imagem × questão
 * por sobreposição em vez de por página.
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<ExtractedPdf> {
  let loadingTask: { promise: Promise<PdfDocumentLike>; destroy: () => Promise<void> };
  try {
    loadingTask = getDocument({
      data: bytes,
      verbosity: 0,
    }) as unknown as typeof loadingTask;
  } catch (err) {
    console.error("[pdf-text-extractor] getDocument setup falhou", err);
    throw new PdfExtractionError(
      PDF_EXTRACTION_ERROR_CODES.CORRUPTED,
      "não foi possível abrir o PDF",
    );
  }

  try {
    let pdf: PdfDocumentLike;
    try {
      pdf = await loadingTask.promise;
    } catch (err) {
      console.error("[pdf-text-extractor] getDocument promise rejeitou", err);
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
      const { text, lines } = buildLines(textContent.items);
      const images = collectImageBoxes(opList);
      pages.push({
        pageNumber: n,
        text,
        lines,
        images,
        hasImage: images.length > 0,
      });
      await page.cleanup();
    }
    return { pageCount: pdf.numPages, pages };
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

type TextItem = { str: string; hasEOL?: boolean; transform?: number[] };
type TextContent = { items: TextItem[] };
type OpList = { fnArray: number[]; argsArray: unknown[] };
type PdfPageLike = {
  getTextContent: () => Promise<TextContent>;
  getOperatorList: () => Promise<OpList>;
  cleanup: () => Promise<void>;
};
type PdfDocumentLike = {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
};

type Matrix = [number, number, number, number, number, number];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/**
 * Caixas de exibição das imagens: a imagem é pintada no quadrado
 * unitário [0,1]² transformado pela CTM vigente (origem inferior-esquerda).
 */
function collectImageBoxes(opList: OpList): ImageBox[] {
  const boxes: ImageBox[] = [];
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    if (fn === OPS.save) {
      stack.push([...ctm] as Matrix);
    } else if (fn === OPS.restore) {
      const prev = stack.pop();
      if (prev) ctm = prev;
    } else if (fn === OPS.transform) {
      ctm = multiply(ctm, opList.argsArray[i] as Matrix);
    } else if (IMAGE_OPS.has(fn)) {
      const xs = [ctm[4], ctm[4] + ctm[0], ctm[4] + ctm[2], ctm[4] + ctm[0] + ctm[2]];
      const ys = [ctm[5], ctm[5] + ctm[1], ctm[5] + ctm[3], ctm[5] + ctm[1] + ctm[3]];
      boxes.push({
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      });
    }
  }
  return boxes;
}

function cleanText(out: string): string {
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function buildLines(items: TextItem[]): { text: string; lines: TextLine[] } {
  let current = "";
  let currentY = 0;
  const lines: TextLine[] = [];
  const pushLine = () => {
    lines.push({ text: current, y: currentY });
    current = "";
  };
  for (const item of items) {
    if (current === "" && typeof item.transform?.[5] === "number") {
      currentY = item.transform[5] as number;
    }
    current += item.str;
    if (item.hasEOL) {
      pushLine();
    } else {
      current += " ";
    }
  }
  if (current !== "") pushLine();
  const text = cleanText(lines.map((l) => l.text).join("\n"));
  // Re-alinha: o parser divide por /\r?\n/; garante 1:1 com esse split.
  const aligned = text.split(/\r?\n/);
  const out: TextLine[] = aligned.map((t, i) => ({ text: t, y: lines[i]?.y ?? 0 }));
  if (out.length !== lines.length) {
    // Segurança: sem alinhamento exato, invalida a geometria (o parser
    // usa fallback conservador por página).
    return { text, lines: [] };
  }
  return { text, lines: out };
}
