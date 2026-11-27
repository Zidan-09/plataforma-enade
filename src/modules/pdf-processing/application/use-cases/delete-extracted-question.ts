import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  EXTRACTED_DELETION_ERROR_CODES,
  ExtractedDeletionError,
} from "../../domain/extracted-deletion";

export type DeleteExtractedDeps = {
  findExtractedById: (id: string) => Promise<{
    id: string;
    importId: string;
    ignoredReason: string | null;
  } | null>;
  findImportById: (id: string) => Promise<{ id: string; reviewedAt: Date | null } | null>;
  deleteExtracted: (id: string) => Promise<void>;
};

/**
 * RF05b: exclusão de questão extraída durante a revisão (ex.: falso
 * positivo do parser). Irreversível na interface (modal de aviso).
 * Bloqueia ignoradas (ADR-006: fora do banco oficial), import de outro
 * contexto e import já revisado (decisão travada).
 */
export async function deleteExtractedQuestion(
  deps: DeleteExtractedDeps,
  session: SessionData | null,
  extractedId: string,
  importId: string,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const row = await deps.findExtractedById(extractedId);
  if (!row) {
    throw new ExtractedDeletionError(
      EXTRACTED_DELETION_ERROR_CODES.NOT_FOUND,
      "questão não encontrada",
    );
  }
  if (row.importId !== importId) {
    throw new ExtractedDeletionError(
      EXTRACTED_DELETION_ERROR_CODES.IMPORT_MISMATCH,
      "questão não pertence a esta importação",
    );
  }
  if (row.ignoredReason) {
    throw new ExtractedDeletionError(
      EXTRACTED_DELETION_ERROR_CODES.BLOCKED_IGNORED,
      "questão ignorada não pode ser excluída",
    );
  }
  const imp = await deps.findImportById(row.importId);
  if (!imp) {
    throw new ExtractedDeletionError(
      EXTRACTED_DELETION_ERROR_CODES.NOT_FOUND,
      "importação não encontrada",
    );
  }
  if (imp.reviewedAt) {
    throw new ExtractedDeletionError(
      EXTRACTED_DELETION_ERROR_CODES.BLOCKED_REVIEWED,
      "importação já revisada não pode ser alterada",
    );
  }
  await deps.deleteExtracted(extractedId);
}
