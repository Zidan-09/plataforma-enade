export const EXTRACTED_DELETION_ERROR_CODES = {
  NOT_FOUND: "NOT_FOUND",
  IMPORT_MISMATCH: "IMPORT_MISMATCH",
  BLOCKED_IGNORED: "BLOCKED_IGNORED",
  BLOCKED_REVIEWED: "BLOCKED_REVIEWED",
} as const;

export type ExtractedDeletionErrorCode =
  (typeof EXTRACTED_DELETION_ERROR_CODES)[keyof typeof EXTRACTED_DELETION_ERROR_CODES];

export class ExtractedDeletionError extends Error {
  readonly code: ExtractedDeletionErrorCode;

  constructor(code: ExtractedDeletionErrorCode, message: string) {
    super(message);
    this.name = "ExtractedDeletionError";
    this.code = code;
  }
}
