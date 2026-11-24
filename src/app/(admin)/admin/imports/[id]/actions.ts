"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/modules/identity/domain/policies";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { PdfExtractionError } from "@/modules/pdf-processing/domain/extraction-errors";
import { completePdfReview } from "@/modules/pdf-processing/application/use-cases/complete-pdf-review";
import {
  readTempPdfBytes,
  runPdfExtraction,
} from "@/modules/pdf-processing/application/use-cases/run-pdf-extraction";
import {
  findImportById,
  markImportCompleted,
  markImportFailed,
  markImportProcessing,
  markImportReviewed,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { replaceExtractedQuestions } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { extractPdfPages } from "@/modules/pdf-processing/infrastructure/pdf-text-extractor";
import { deleteTempPdf } from "@/modules/pdf-processing/infrastructure/temp-file-store";

export type ReviewActionState = { error: string | null; ok: boolean };

const FORBIDDEN_MSG = "Acesso restrito ao administrador.";

/**
 * Adapter fino: dispara a extração real (pdfjs, sem renderer OCR) e
 * revalida a página para exibir o resultado.
 */
export async function processImportAction(
  importId: string,
  _prev: ReviewActionState,
): Promise<ReviewActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await runPdfExtraction(
      {
        findImportById,
        markProcessing: markImportProcessing,
        markCompleted: markImportCompleted,
        markFailed: markImportFailed,
        replaceExtracted: replaceExtractedQuestions,
        readTempPdf: readTempPdfBytes,
        extractPages: extractPdfPages,
      },
      session,
      importId,
    );
  } catch (err) {
    if (err instanceof PdfExtractionError) {
      return { error: err.message, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath(`/admin/imports/${importId}`);
  return { error: null, ok: true };
}

/**
 * Adapter fino: conclui a revisão (gatilho do expurgo, ADR-007).
 */
export async function finishReviewAction(
  importId: string,
  _prev: ReviewActionState,
): Promise<ReviewActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await completePdfReview(
      { findImportById, markImportReviewed, deleteTempPdf },
      session,
      importId,
    );
  } catch {
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath(`/admin/imports/${importId}`);
  return { error: null, ok: true };
}
