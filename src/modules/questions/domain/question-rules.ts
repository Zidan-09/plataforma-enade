export type AlternativeInput = {
  label: string;
  content: string;
  isCorrect: boolean;
};

export class QuestionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionValidationError";
  }
}

/**
 * PB12/RN01: cada questão utilizada em prova deve ter exatamente
 * uma alternativa correta. Validação de domínio pura (sem I/O).
 */
export function validateExactlyOneCorrect(
  alternatives: AlternativeInput[],
): void {
  if (alternatives.length === 0) {
    throw new QuestionValidationError("question must have alternatives");
  }
  const correct = alternatives.filter((a) => a.isCorrect);
  if (correct.length !== 1) {
    throw new QuestionValidationError(
      `question must have exactly one correct alternative, got ${correct.length}`,
    );
  }
  const labels = alternatives.map((a) => a.label);
  if (new Set(labels).size !== labels.length) {
    throw new QuestionValidationError("alternative labels must be unique");
  }
  for (const alt of alternatives) {
    if (!alt.label.trim() || !alt.content.trim()) {
      throw new QuestionValidationError(
        "alternative label and content must not be empty",
      );
    }
  }
}

/**
 * RN08/ADR-006: questão com conteúdo não textual é ignorada e
 * nunca pode ser aprovada como oficial.
 */
export function canApproveExtractedQuestion(input: {
  ignoredReason: string | null;
}): boolean {
  return input.ignoredReason === null;
}
