export const ATTEMPT_ERROR_CODES = {
  EXAM_NOT_PUBLISHED: "EXAM_NOT_PUBLISHED",
  ATTEMPT_FINISHED: "ATTEMPT_FINISHED",
  FOREIGN_QUESTION: "FOREIGN_QUESTION",
  FOREIGN_ALTERNATIVE: "FOREIGN_ALTERNATIVE",
  INCOMPLETE_ANSWERS: "INCOMPLETE_ANSWERS",
  ATTEMPT_NOT_FOUND: "ATTEMPT_NOT_FOUND",
} as const;

export type AttemptErrorCode =
  (typeof ATTEMPT_ERROR_CODES)[keyof typeof ATTEMPT_ERROR_CODES];

export class AttemptError extends Error {
  readonly code: AttemptErrorCode;

  constructor(code: AttemptErrorCode, message: string) {
    super(message);
    this.name = "AttemptError";
    this.code = code;
  }
}

export type AttemptStatus = "IN_PROGRESS" | "COMPLETED";

/**
 * RN04: respostas só enquanto IN_PROGRESS. COMPLETED é terminal para
 * operações comuns.
 */
export function assertAnswerable(status: AttemptStatus): void {
  if (status !== "IN_PROGRESS") {
    throw new AttemptError(
      ATTEMPT_ERROR_CODES.ATTEMPT_FINISHED,
      "tentativa já finalizada",
    );
  }
}
