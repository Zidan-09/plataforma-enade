export const EXTRACTED_EDIT_ERROR_CODES = {
  BAD_NUMBER: "BAD_NUMBER",
  EMPTY_STATEMENT: "EMPTY_STATEMENT",
  STATEMENT_TOO_LONG: "STATEMENT_TOO_LONG",
  NO_ALTERNATIVES: "NO_ALTERNATIVES",
  TOO_MANY_ALTERNATIVES: "TOO_MANY_ALTERNATIVES",
  BAD_LABEL: "BAD_LABEL",
  DUP_LABEL: "DUP_LABEL",
  EMPTY_CONTENT: "EMPTY_CONTENT",
  BLOCKED_IGNORED: "BLOCKED_IGNORED",
  BLOCKED_REVIEWED: "BLOCKED_REVIEWED",
} as const;

export type ExtractedEditErrorCode =
  (typeof EXTRACTED_EDIT_ERROR_CODES)[keyof typeof EXTRACTED_EDIT_ERROR_CODES];

export class ExtractedEditError extends Error {
  readonly code: ExtractedEditErrorCode;

  constructor(code: ExtractedEditErrorCode, message: string) {
    super(message);
    this.name = "ExtractedEditError";
    this.code = code;
  }
}

/** Teto do MVP: enunciados reais do ENADE ficam bem abaixo disso. */
export const MAX_STATEMENT_LENGTH = 5000;
/** ENADE usa A–E; 10 é teto de segurança para casos anômalos. */
export const MAX_ALTERNATIVES = 10;
const ALLOWED_LABELS = ["A", "B", "C", "D", "E"] as const;

export type EditableAlternative = {
  label: string;
  content: string;
};

export type ExtractedEditInput = {
  detectedNumber: number | null;
  statement: string;
  alternatives: EditableAlternative[];
};

/**
 * RF05: valida a correção manual da questão extraída. Não trata de
 * gabarito (PB06) nem de aprovação (PB07).
 */
export function validateExtractedEdit(input: ExtractedEditInput): void {
  if (
    input.detectedNumber != null &&
    (!Number.isInteger(input.detectedNumber) || input.detectedNumber <= 0)
  ) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.BAD_NUMBER,
      "numeração deve ser um inteiro positivo",
    );
  }
  const statement = input.statement.trim();
  if (!statement) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.EMPTY_STATEMENT,
      "enunciado não pode ser vazio",
    );
  }
  if (statement.length > MAX_STATEMENT_LENGTH) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.STATEMENT_TOO_LONG,
      `enunciado excede ${MAX_STATEMENT_LENGTH} caracteres`,
    );
  }
  if (input.alternatives.length === 0) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.NO_ALTERNATIVES,
      "questão precisa de ao menos uma alternativa",
    );
  }
  if (input.alternatives.length > MAX_ALTERNATIVES) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.TOO_MANY_ALTERNATIVES,
      `máximo de ${MAX_ALTERNATIVES} alternativas`,
    );
  }
  const labels = input.alternatives.map((a) => a.label.trim().toUpperCase());
  for (const label of labels) {
    if (!(ALLOWED_LABELS as readonly string[]).includes(label)) {
      throw new ExtractedEditError(
        EXTRACTED_EDIT_ERROR_CODES.BAD_LABEL,
        "rótulos permitidos: A, B, C, D, E",
      );
    }
  }
  if (new Set(labels).size !== labels.length) {
    throw new ExtractedEditError(
      EXTRACTED_EDIT_ERROR_CODES.DUP_LABEL,
      "rótulos de alternativa devem ser únicos",
    );
  }
  for (const alt of input.alternatives) {
    if (!alt.content.trim()) {
      throw new ExtractedEditError(
        EXTRACTED_EDIT_ERROR_CODES.EMPTY_CONTENT,
        "conteúdo da alternativa não pode ser vazio",
      );
    }
  }
}
