"use server";

import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { assertAdmin } from "@/modules/identity/domain/policies";
import { AuthError } from "@/modules/identity/domain/errors";
import { PdfValidationError } from "@/modules/pdf-processing/domain/errors";
import { requestPdfImport } from "@/modules/pdf-processing/application/use-cases/request-pdf-import";
import {
  createPendingImport,
  findImportByHash,
  listRecentImports,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { saveTempPdf } from "@/modules/pdf-processing/infrastructure/temp-file-store";

export type UploadState = { error: string | null; importId: string | null };

/**
 * Server Action: adapter fino. Sessão ADMIN no servidor, validação de
 * formato e delegação ao caso de uso. Mensagens sanitizadas.
 */
export async function uploadPdfAction(
  _prev: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: "Acesso restrito ao administrador.", importId: null };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { error: "Selecione um arquivo PDF.", importId: null };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  // redirect() lança NEXT_REDIRECT e jamais pode ficar dentro do
  // try/catch abaixo, senão o sucesso vira "Falha temporária".
  let result;
  try {
    result = await requestPdfImport(
      { createPendingImport, findImportByHash, saveTempPdf },
      session,
      session.userId,
      {
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        bytes,
      },
    );
  } catch (err) {
    if (err instanceof PdfValidationError) {
      return { error: err.message, importId: null };
    }
    if (err instanceof AuthError) {
      return { error: "Acesso restrito ao administrador.", importId: null };
    }
    return { error: "Falha temporária. Tente novamente.", importId: null };
  }
  if (result.duplicate) {
    return { error: "Arquivo já importado anteriormente.", importId: result.importId };
  }
  redirect("/admin/imports");
}

export async function getRecentImports() {
  const session = await getCurrentSession();
  assertAdmin(session);
  return listRecentImports(20);
}
