import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import { sha256Hex } from "../../domain/content-hash";
import {
  validatePdfUpload,
  type PdfUploadInput,
} from "../../domain/pdf-validation";
import type { RequestPdfImportResult } from "../dto";

export type RequestPdfImportDeps = {
  createPendingImport: (input: {
    originalFileName: string;
    contentHash: string;
    createdById: string;
  }) => Promise<{ id: string }>;
  findImportByHash: (
    contentHash: string,
  ) => Promise<{
    id: string;
    status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  } | null>;
  saveTempPdf: (importId: string, bytes: Uint8Array) => Promise<string>;
};

/**
 * RF02: recebe o upload validado e registra a importação PENDING.
 * O bytes vai só para o diretório temporário (expurgado na revisão).
 * Arquivo já importado (mesmo hash) retorna o registro existente.
 */
export async function requestPdfImport(
  deps: RequestPdfImportDeps,
  session: SessionData | null,
  actorUserId: string,
  input: PdfUploadInput,
): Promise<RequestPdfImportResult> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  validatePdfUpload(input);
  const contentHash = sha256Hex(input.bytes);

  const existing = await deps.findImportByHash(contentHash);
  if (existing) {
    return { importId: existing.id, status: existing.status, duplicate: true };
  }

  const created = await deps.createPendingImport({
    originalFileName: input.fileName,
    contentHash,
    createdById: actorUserId,
  });
  await deps.saveTempPdf(created.id, input.bytes);
  return { importId: created.id, status: "PENDING", duplicate: false };
}
