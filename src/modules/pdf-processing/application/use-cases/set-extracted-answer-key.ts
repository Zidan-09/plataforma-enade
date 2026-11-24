import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  EXTRACTED_EDIT_ERROR_CODES,
  ExtractedEditError,
} from "../../domain/extracted-editing";
import {
  toLabelList,
  validateAnswerKeyMark,
} from "../../domain/extracted-answer-key";
import { PdfImportNotFoundError } from "../../domain/errors";

export type SetAnswerKeyDeps = {
  findExtractedById: (id: string) => Promise<{
    id: string;
    importId: string;
    ignoredReason: string | null;
    detectedAlternatives: unknown;
  } | null>;
  findImportById: (id: string) => Promise<{ id: string; reviewedAt: Date | null } | null>;
  setAnswerKey: (id: string, label: string) => Promise<void>;
};

export type AnswerKeyCompleteness = {
  total: number;
  marked: number;
  missing: number;
  complete: boolean;
};

/**
 * RF06: registra (ou troca) a alternativa correta da questão extraída.
 * Troca liberada até a revisão; IGNORED e revisado bloqueados.
 */
export async function setExtractedAnswerKey(
  deps: SetAnswerKeyDeps,
  session: SessionData | null,
  extractedId: string,
  label: string,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const row = await deps.findExtractedById(extractedId);
  if (!row) {
    throw new PdfImportNotFoundError(extractedId);
  }
  if (row.ignoredReason) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.BLOCKED_IGNORED,
      "questão ignorada não pode ter gabarito",
    );
  }
  const imp = await deps.findImportById(row.importId);
  if (!imp) {
    throw new PdfImportNotFoundError(row.importId);
  }
  if (imp.reviewedAt) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.BLOCKED_REVIEWED,
      "importação já revisada não pode ter gabarito alterado",
    );
  }
  const normalized = validateAnswerKeyMark(toLabelList(row.detectedAlternatives), label);
  await deps.setAnswerKey(extractedId, normalized);
}

/**
 * Contagem para o PB07/RN01: gabarito completo = toda PENDING marcada.
 */
export function summarizeCompleteness(
  rows: { ignoredReason: string | null; correctLabel: string | null }[],
): AnswerKeyCompleteness {
  const pending = rows.filter((r) => !r.ignoredReason);
  const marked = pending.filter((r) => r.correctLabel).length;
  return {
    total: pending.length,
    marked,
    missing: pending.length - marked,
    complete: pending.length > 0 && marked === pending.length,
  };
}
