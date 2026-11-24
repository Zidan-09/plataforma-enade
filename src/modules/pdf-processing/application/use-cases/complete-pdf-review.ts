import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import { PdfImportNotFoundError } from "../../domain/errors";

export type CompletePdfReviewDeps = {
  findImportById: (id: string) => Promise<{ id: string; status: string } | null>;
  markImportReviewed: (id: string) => Promise<void>;
  deleteTempPdf: (importId: string) => Promise<void>;
};

/**
 * ADR-007: a conclusão da revisão (PB04/05) é o gatilho do expurgo.
 * Marca reviewedAt e deleta o binário temporário. Idempotente.
 */
export async function completePdfReview(
  deps: CompletePdfReviewDeps,
  session: SessionData | null,
  importId: string,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const record = await deps.findImportById(importId);
  if (!record) {
    throw new PdfImportNotFoundError(importId);
  }
  await deps.markImportReviewed(importId);
  await deps.deleteTempPdf(importId);
}
