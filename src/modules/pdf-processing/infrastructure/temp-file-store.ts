import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

function baseDir(): string {
  return process.env.PDF_TMP_DIR ?? join(tmpdir(), "enade-pdf");
}

/**
 * ADR-007: o binário vive só em diretório temporário entre o upload e
 * a revisão, em path derivado do importId (sem coluna nova no banco).
 * Nunca é storage durável; o expurgo é garantido pelo caso de uso de
 * conclusão da revisão.
 */
export function tempPdfPath(importId: string): string {
  return join(baseDir(), `${importId}.pdf`);
}

export async function saveTempPdf(
  importId: string,
  bytes: Uint8Array,
): Promise<string> {
  const dir = baseDir();
  await mkdir(dir, { recursive: true });
  const filePath = tempPdfPath(importId);
  await writeFile(filePath, bytes);
  return filePath;
}

export async function deleteTempPdf(importId: string): Promise<void> {
  await rm(tempPdfPath(importId), { force: true }).catch(() => {});
}
