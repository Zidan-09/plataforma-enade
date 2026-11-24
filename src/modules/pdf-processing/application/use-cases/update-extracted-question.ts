import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  EXTRACTED_EDIT_ERROR_CODES,
  ExtractedEditError,
  validateExtractedEdit,
  type ExtractedEditInput,
} from "../../domain/extracted-editing";
import { PdfImportNotFoundError } from "../../domain/errors";

export type UpdateExtractedDeps = {
  findExtractedById: (id: string) => Promise<{
    id: string;
    importId: string;
    ignoredReason: string | null;
  } | null>;
  findImportById: (id: string) => Promise<{ id: string; reviewedAt: Date | null } | null>;
  updateExtracted: (
    id: string,
    input: {
      detectedNumber: number | null;
      statement: string;
      alternatives: { label: string; content: string }[];
    },
  ) => Promise<void>;
};

/**
 * RF05: correção manual (número, enunciado, alternativas com
 * inclusão/exclusão por reenvio da lista). Bloqueia IGNORED (ADR-006)
 * e import já revisado (decisão travada no PB05).
 */
export async function updateExtractedQuestion(
  deps: UpdateExtractedDeps,
  session: SessionData | null,
  extractedId: string,
  input: ExtractedEditInput,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  validateExtractedEdit(input);
  const row = await deps.findExtractedById(extractedId);
  if (!row) {
    throw new PdfImportNotFoundError(extractedId);
  }
  if (row.ignoredReason) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.BLOCKED_IGNORED,
      "questão ignorada não pode ser editada",
    );
  }
  const imp = await deps.findImportById(row.importId);
  if (!imp) {
    throw new PdfImportNotFoundError(row.importId);
  }
  if (imp.reviewedAt) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.BLOCKED_REVIEWED,
      "importação já revisada não pode ser editada",
    );
  }
  await deps.updateExtracted(extractedId, {
    detectedNumber: input.detectedNumber,
    statement: input.statement.trim(),
    alternatives: input.alternatives.map((a) => ({
      label: a.label.trim().toUpperCase(),
      content: a.content.trim(),
    })),
  });
}
