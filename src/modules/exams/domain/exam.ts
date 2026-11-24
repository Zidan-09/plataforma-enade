export const EXAM_ERROR_CODES = {
  INVALID_TRANSITION: "INVALID_TRANSITION",
  IMMUTABLE_PUBLISHED: "IMMUTABLE_PUBLISHED",
  INVALID_METADATA: "INVALID_METADATA",
  NO_QUESTIONS: "NO_QUESTIONS",
  INVALID_ORDER: "INVALID_ORDER",
  EMPTY_STATEMENT: "EMPTY_STATEMENT",
  INVALID_ALTERNATIVES: "INVALID_ALTERNATIVES",
  PUBLISH_CONFLICT: "PUBLISH_CONFLICT",
} as const;

export type ExamErrorCode =
  (typeof EXAM_ERROR_CODES)[keyof typeof EXAM_ERROR_CODES];

export class ExamError extends Error {
  readonly code: ExamErrorCode;

  constructor(code: ExamErrorCode, message: string) {
    super(message);
    this.name = "ExamError";
    this.code = code;
  }
}

export type ExamStatus = "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE";

const ALLOWED_TRANSITIONS: Record<ExamStatus, ExamStatus[]> = {
  DRAFT: ["REVIEW"],
  REVIEW: ["PUBLISHED", "DRAFT"],
  PUBLISHED: ["UNAVAILABLE"],
  UNAVAILABLE: ["DRAFT"],
};

/**
 * Fluxo travado no PB07: DRAFT→REVIEW→PUBLISHED, com devolução
 * REVIEW→DRAFT e retirada PUBLISHED→UNAVAILABLE. Publicada é imutável:
 * nenhuma transição parte de PUBLISHED além de UNAVAILABLE.
 */
export function assertTransition(from: ExamStatus, to: ExamStatus): void {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new ExamError(
      EXAM_ERROR_CODES.INVALID_TRANSITION,
      `transição inválida: ${from} → ${to}`,
    );
  }
}

export function assertMutable(status: ExamStatus): void {
  if (status === "PUBLISHED") {
    throw new ExamError(
      EXAM_ERROR_CODES.IMMUTABLE_PUBLISHED,
      "prova publicada não pode ser alterada",
    );
  }
}

export type PublishableAlternative = {
  label: string;
  content: string;
  isCorrect: boolean;
};

export type PublishableQuestion = {
  position: number;
  statement: string;
  alternatives: PublishableAlternative[];
};

/**
 * RN01: validações de publicação (metadados, ≥1 questão, ordem,
 * enunciados, alternativas e exatamente uma correta por questão).
 */
export function validatePublishable(input: {
  title: string;
  year: number;
  course: string;
  questions: PublishableQuestion[];
}): void {
  if (
    !input.title.trim() ||
    !input.course.trim() ||
    !Number.isInteger(input.year) ||
    input.year < 1900 ||
    input.year > 2100
  ) {
    throw new ExamError(
      EXAM_ERROR_CODES.INVALID_METADATA,
      "título, ano e curso são obrigatórios",
    );
  }
  if (input.questions.length === 0) {
    throw new ExamError(
      EXAM_ERROR_CODES.NO_QUESTIONS,
      "prova precisa de ao menos uma questão",
    );
  }
  const positions = input.questions.map((q) => q.position);
  const ordered = [...positions].sort((a, b) => a - b);
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i] !== i + 1) {
      throw new ExamError(
        EXAM_ERROR_CODES.INVALID_ORDER,
        "posições das questões devem ser sequenciais a partir de 1",
      );
    }
  }
  for (const q of input.questions) {
    if (!q.statement.trim()) {
      throw new ExamError(
        EXAM_ERROR_CODES.EMPTY_STATEMENT,
        "enunciado não pode ser vazio",
      );
    }
    if (q.alternatives.length < 2) {
      throw new ExamError(
        EXAM_ERROR_CODES.INVALID_ALTERNATIVES,
        "questão precisa de ao menos duas alternativas",
      );
    }
    const labels = q.alternatives.map((a) => a.label);
    if (new Set(labels).size !== labels.length) {
      throw new ExamError(
        EXAM_ERROR_CODES.INVALID_ALTERNATIVES,
        "rótulos de alternativa devem ser únicos",
      );
    }
    for (const a of q.alternatives) {
      if (!a.label.trim() || !a.content.trim()) {
        throw new ExamError(
          EXAM_ERROR_CODES.INVALID_ALTERNATIVES,
          "alternativas devem ter rótulo e conteúdo",
        );
      }
    }
    const correct = q.alternatives.filter((a) => a.isCorrect);
    if (correct.length !== 1) {
      throw new ExamError(
        EXAM_ERROR_CODES.INVALID_ALTERNATIVES,
        "cada questão deve ter exatamente uma alternativa correta",
      );
    }
  }
}
