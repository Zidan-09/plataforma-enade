export const ANSWER_KEY_ERROR_CODES = {
  NO_ALTERNATIVES: "NO_ALTERNATIVES",
  UNKNOWN_LABEL: "UNKNOWN_LABEL",
} as const;

export type AnswerKeyErrorCode =
  (typeof ANSWER_KEY_ERROR_CODES)[keyof typeof ANSWER_KEY_ERROR_CODES];

export class AnswerKeyError extends Error {
  readonly code: AnswerKeyErrorCode;

  constructor(code: AnswerKeyErrorCode, message: string) {
    super(message);
    this.name = "AnswerKeyError";
    this.code = code;
  }
};

/**
 * Normaliza o JSON persistido para a lista de rótulos.
 */
export function toLabelList(value: unknown): { label: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (a): a is { label: string } =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as { label: unknown }).label === "string",
    )
    .map((a) => ({ label: a.label }));
}

/**
 * RF06: o rótulo marcado deve existir entre as alternativas da questão.
 * A unicidade (exatamente uma) é garantida por construção: set substitui.
 */
export function validateAnswerKeyMark(
  alternatives: { label: string }[],
  label: string,
): string {
  if (alternatives.length === 0) {
    throw new AnswerKeyError(
      ANSWER_KEY_ERROR_CODES.NO_ALTERNATIVES,
      "questão sem alternativas não pode ter gabarito",
    );
  }
  const normalized = label.trim().toUpperCase();
  const found = alternatives.some(
    (a) => a.label.trim().toUpperCase() === normalized,
  );
  if (!found) {
    throw new AnswerKeyError(
      ANSWER_KEY_ERROR_CODES.UNKNOWN_LABEL,
      "rótulo não pertence às alternativas da questão",
    );
  }
  return normalized;
}
