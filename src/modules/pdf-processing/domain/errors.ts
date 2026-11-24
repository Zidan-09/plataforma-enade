export const PDF_UPLOAD_ERROR_CODES = {
  INVALID_TYPE: "INVALID_TYPE",
  CORRUPTED: "CORRUPTED",
  TOO_LARGE: "TOO_LARGE",
  EMPTY: "EMPTY",
  TOO_MANY_PAGES: "TOO_MANY_PAGES",
} as const;

export type PdfUploadErrorCode =
  (typeof PDF_UPLOAD_ERROR_CODES)[keyof typeof PDF_UPLOAD_ERROR_CODES];

export class PdfValidationError extends Error {
  readonly code: PdfUploadErrorCode;

  constructor(code: PdfUploadErrorCode, message: string) {
    super(message);
    this.name = "PdfValidationError";
    this.code = code;
  }
}

export class PdfImportNotFoundError extends Error {
  constructor(importId: string) {
    super(`pdf import não encontrado: ${importId}`);
    this.name = "PdfImportNotFoundError";
  }
}
