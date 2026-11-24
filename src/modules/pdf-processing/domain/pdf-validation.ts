import { PdfValidationError, PDF_UPLOAD_ERROR_CODES } from "./errors";

/** Teto acordado para o MVP: 20MB por arquivo. */
export const PDF_MAX_BYTES = 20 * 1024 * 1024;
/** Teto acordado para o MVP: 1000 páginas por arquivo. */
export const PDF_MAX_PAGES = 1000;

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export type PdfUploadInput = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
};

function hasPdfMagic(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC.length) return false;
  return PDF_MAGIC.every((b, i) => bytes[i] === b);
}

/**
 * RF02: valida o upload no servidor sem confiar em nome/extensão do
 * cliente. Conteúdo real (magic bytes), tipo e tamanho.
 */
export function validatePdfUpload(input: PdfUploadInput): void {
  if (!input.fileName.toLowerCase().endsWith(".pdf")) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.INVALID_TYPE,
      "arquivo deve ter extensão .pdf",
    );
  }
  if (input.mimeType !== "application/pdf") {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.INVALID_TYPE,
      "tipo de arquivo inválido",
    );
  }
  if (input.sizeBytes <= 0 || input.bytes.length === 0) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.EMPTY,
      "arquivo vazio",
    );
  }
  if (input.sizeBytes > PDF_MAX_BYTES || input.bytes.length > PDF_MAX_BYTES) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.TOO_LARGE,
      `arquivo excede o limite de ${PDF_MAX_BYTES / 1024 / 1024}MB`,
    );
  }
  if (!hasPdfMagic(input.bytes)) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.CORRUPTED,
      "arquivo não é um PDF válido",
    );
  }
}

/** Contagem de páginas é preenchida/verificada na extração (PB03). */
export function validatePageCount(pageCount: number): void {
  if (!Number.isInteger(pageCount) || pageCount <= 0) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.CORRUPTED,
      "não foi possível ler as páginas do PDF",
    );
  }
  if (pageCount > PDF_MAX_PAGES) {
    throw new PdfValidationError(
      PDF_UPLOAD_ERROR_CODES.TOO_MANY_PAGES,
      `PDF excede o limite de ${PDF_MAX_PAGES} páginas`,
    );
  }
}
