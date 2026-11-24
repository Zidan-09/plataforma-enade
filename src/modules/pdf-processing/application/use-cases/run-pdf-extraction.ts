import { readFile } from "node:fs/promises";
import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import { PdfExtractionError, PDF_EXTRACTION_ERROR_CODES } from "../../domain/extraction-errors";
import { PdfValidationError } from "../../domain/errors";
import { parseQuestionsFromPages } from "../../domain/question-parser";
import { tempPdfPath } from "../../infrastructure/temp-file-store";
import type { ExtractedRowInput } from "../../infrastructure/extracted-question-repository";

export async function readTempPdfBytes(importId: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(tempPdfPath(importId)));
}

export type RunPdfExtractionDeps = {
  findImportById: (id: string) => Promise<{ id: string; status: string } | null>;
  markProcessing: (id: string) => Promise<void>;
  markCompleted: (id: string, pageCount: number) => Promise<void>;
  markFailed: (id: string, code: string, message: string) => Promise<void>;
  replaceExtracted: (importId: string, rows: ExtractedRowInput[]) => Promise<number>;
  readTempPdf: (importId: string) => Promise<Uint8Array>;
  extractPages: (bytes: Uint8Array) => Promise<{
    pageCount: number;
    pages: { pageNumber: number; text: string; hasImage: boolean }[];
  }>;
  recognizeOcrPage?: (pageNumber: number) => Promise<string>;
};

export type RunPdfExtractionResult = {
  importId: string;
  pageCount: number;
  extracted: number;
  ignored: number;
};

/**
 * PB03 / ADR-004: executa a extração da importação PENDING (ou nova
 * tentativa de FAILED). TEXT via pdfjs; OCR somente onde não há texto
 * utilizável e há renderizador injetado — sem ele, falha explícita
 * OCR_REQUIRED em vez de resultado silenciosamente incompleto.
 */
export async function runPdfExtraction(
  deps: RunPdfExtractionDeps,
  session: SessionData | null,
  importId: string,
): Promise<RunPdfExtractionResult> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const record = await deps.findImportById(importId);
  if (!record) {
    throw new PdfExtractionError(
      PDF_EXTRACTION_ERROR_CODES.MISSING_FILE,
      "importação não encontrada",
    );
  }
  if (record.status !== "PENDING" && record.status !== "FAILED") {
    throw new PdfExtractionError(
      PDF_EXTRACTION_ERROR_CODES.ALREADY_PROCESSED,
      "importação já processada",
    );
  }

  await deps.markProcessing(importId);
  try {
    let bytes: Uint8Array;
    try {
      bytes = await deps.readTempPdf(importId);
    } catch {
      throw new PdfExtractionError(
        PDF_EXTRACTION_ERROR_CODES.MISSING_FILE,
        "arquivo temporário ausente (já revisado ou expirado?)",
      );
    }

    const { pageCount, pages } = await deps.extractPages(bytes);

    const rows: ExtractedRowInput[] = [];
    let ignored = 0;
    for (const page of pages) {
      let text = page.text;
      let method: "TEXT" | "OCR" = "TEXT";
      if (!text && page.hasImage) {
        if (!deps.recognizeOcrPage) {
          throw new PdfExtractionError(
            PDF_EXTRACTION_ERROR_CODES.OCR_REQUIRED,
            `página ${page.pageNumber} exige OCR ainda não habilitado neste ambiente`,
          );
        }
        text = await deps.recognizeOcrPage(page.pageNumber);
        method = "OCR";
      }
      if (!text) continue;
      for (const q of parseQuestionsFromPages([
        { pageNumber: page.pageNumber, text, hasImage: page.hasImage },
      ])) {
        const ignoredReason = q.probablyNonTextual ? "NON_TEXTUAL_CONTENT" : null;
        if (ignoredReason) ignored += 1;
        rows.push({
          detectedNumber: q.detectedNumber,
          statement: q.statement,
          alternatives: q.alternatives,
          page: q.page,
          method,
          ignoredReason,
          alerts: q.alerts,
        });
      }
    }

    await deps.replaceExtracted(importId, rows);
    await deps.markCompleted(importId, pageCount);
    return { importId, pageCount, extracted: rows.length, ignored };
  } catch (err) {
    if (
      err instanceof PdfExtractionError ||
      err instanceof PdfValidationError
    ) {
      await deps.markFailed(importId, err.code, err.message);
    } else {
      await deps.markFailed(importId, "EXTRACTION_FAILED", "falha na extração");
    }
    throw err;
  }
}
