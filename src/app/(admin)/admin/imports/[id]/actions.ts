"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/modules/identity/domain/policies";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { PdfExtractionError } from "@/modules/pdf-processing/domain/extraction-errors";
import { ExtractedEditError } from "@/modules/pdf-processing/domain/extracted-editing";
import { AnswerKeyError } from "@/modules/pdf-processing/domain/extracted-answer-key";
import { updateExtractedQuestion } from "@/modules/pdf-processing/application/use-cases/update-extracted-question";
import { setExtractedAnswerKey } from "@/modules/pdf-processing/application/use-cases/set-extracted-answer-key";
import { deleteExtractedQuestion } from "@/modules/pdf-processing/application/use-cases/delete-extracted-question";
import { ExtractedDeletionError } from "@/modules/pdf-processing/domain/extracted-deletion";
import {
  deleteExtractedById,
  findExtractedById,
  setExtractedAnswerKey as persistAnswerKey,
  updateExtractedQuestion as persistExtractedEdit,
} from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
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
 * Adapter fino (RF05): correção manual da questão extraída.
 * Alternativas chegam como listas paralelas labels[]/contents[].
 */
export async function updateExtractedAction(
  extractedId: string,
  importId: string,
  _prev: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  const numberRaw = String(formData.get("number") ?? "").trim();
  const statement = String(formData.get("statement") ?? "");
  const labels = formData.getAll("labels").map(String);
  const contents = formData.getAll("contents").map(String);
  const alternatives = labels.map((label, i) => ({
    label,
    content: contents[i] ?? "",
  }));
  try {
    await updateExtractedQuestion(
      { findExtractedById, findImportById, updateExtracted: persistExtractedEdit },
      session,
      extractedId,
      {
        detectedNumber: numberRaw ? Number(numberRaw) : null,
        statement,
        alternatives,
      },
    );
  } catch (err) {
    if (err instanceof ExtractedEditError) {
      return { error: err.message, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath(`/admin/imports/${importId}`);
  return { error: null, ok: true };
}

/**
 * Adapter fino (RF06): registra a alternativa correta.
 */
export async function setAnswerKeyAction(
  extractedId: string,
  importId: string,
  _prev: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  const label = String(formData.get("correctLabel") ?? "");
  try {
    await setExtractedAnswerKey(
      { findExtractedById, findImportById, setAnswerKey: persistAnswerKey },
      session,
      extractedId,
      label,
    );
  } catch (err) {
    if (err instanceof AnswerKeyError || err instanceof ExtractedEditError) {
      return { error: err.message, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath(`/admin/imports/${importId}`);
  return { error: null, ok: true };
}

/**
 * Adapter fino (RF05b): exclui questão extraída na revisão.
 * redirect/revalidate ficam fora do try (NEXT_REDIRECT não é erro).
 */
export async function deleteExtractedAction(
  extractedId: string,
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
    await deleteExtractedQuestion(
      { findExtractedById, findImportById, deleteExtracted: deleteExtractedById },
      session,
      extractedId,
      importId,
    );
  } catch (err) {
    if (err instanceof ExtractedDeletionError) {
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
