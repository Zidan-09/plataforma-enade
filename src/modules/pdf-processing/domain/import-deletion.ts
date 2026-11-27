export const IMPORT_DELETION_ERROR_CODES = {
  NOT_FOUND: "NOT_FOUND",
  BLOCKED_PROCESSING: "BLOCKED_PROCESSING",
} as const;

export type ImportDeletionErrorCode =
  (typeof IMPORT_DELETION_ERROR_CODES)[keyof typeof IMPORT_DELETION_ERROR_CODES];

export class ImportDeletionError extends Error {
  readonly code: ImportDeletionErrorCode;

  constructor(code: ImportDeletionErrorCode, message: string) {
    super(message);
    this.name = "ImportDeletionError";
    this.code = code;
  }
}
