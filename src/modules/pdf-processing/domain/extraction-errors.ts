export const PDF_EXTRACTION_ERROR_CODES = {
  CORRUPTED: "CORRUPTED",
  TOO_MANY_PAGES: "TOO_MANY_PAGES",
  ALREADY_PROCESSED: "ALREADY_PROCESSED",
  MISSING_FILE: "MISSING_FILE",
  OCR_REQUIRED: "OCR_REQUIRED",
} as const;

export type PdfExtractionErrorCode =
  (typeof PDF_EXTRACTION_ERROR_CODES)[keyof typeof PDF_EXTRACTION_ERROR_CODES];

export class PdfExtractionError extends Error {
  readonly code: PdfExtractionErrorCode;

  constructor(code: PdfExtractionErrorCode, message: string) {
    super(message);
    this.name = "PdfExtractionError";
    this.code = code;
  }
}
