import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  IMPORT_DELETION_ERROR_CODES,
  ImportDeletionError,
} from "../../domain/import-deletion";

export type DeleteImportDeps = {
  findImportById: (id: string) => Promise<{
    id: string;
    status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  } | null>;
  deleteTempFile: (importId: string) => Promise<void>;
  deleteImport: (id: string) => Promise<void>;
};

/**
 * Exclui uma importação e seu intermediário (as questões extraídas caem
 * por cascade; provas oficiais são cópias independentes e sobrevivem).
 * Bloqueia durante PROCESSING (extração em voo) e libera o contentHash
 * para re-upload. Tmp ausente não é erro (idempotente/force).
 */
export async function deletePdfImport(
  deps: DeleteImportDeps,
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
    throw new ImportDeletionError(
      IMPORT_DELETION_ERROR_CODES.NOT_FOUND,
      "importação não encontrada",
    );
  }
  if (record.status === "PROCESSING") {
    throw new ImportDeletionError(
      IMPORT_DELETION_ERROR_CODES.BLOCKED_PROCESSING,
      "extração em andamento: aguarde concluir ou falhar",
    );
  }
  await deps.deleteTempFile(importId);
  await deps.deleteImport(importId);
}
