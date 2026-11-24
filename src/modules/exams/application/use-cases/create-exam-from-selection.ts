import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import { EXAM_ERROR_CODES, ExamError } from "../../domain/exam";
import type { CreateExamInput } from "../dto";

export type CreateExamDeps = {
  findExtractedByIds: (ids: string[]) => Promise<
    {
      id: string;
      importId: string;
      ignoredReason: string | null;
      correctLabel: string | null;
      detectedNumber: number | null;
      detectedStatement: string | null;
      detectedAlternatives: unknown;
    }[]
  >;
  findImportById: (id: string) => Promise<{ id: string; status: string } | null>;
  createExamFull: (input: {
    title: string;
    year: number;
    course: string;
    area?: string;
    showAnswerKeyAfterSubmission: boolean;
    showPerformanceAfterSubmission: boolean;
    createdById: string;
    questions: {
      statement: string;
      sourceNumber: number | null;
      alternatives: { label: string; content: string; isCorrect: boolean }[];
    }[];
  }) => Promise<{ id: string }>;
};

function toAlternatives(value: unknown): { label: string; content: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (a): a is { label: string; content: string } =>
      typeof a === "object" &&
      a !== null &&
      typeof (a as { label: unknown }).label === "string" &&
      typeof (a as { content: unknown }).content === "string",
  );
}

/**
 * RF07: cria prova DRAFT a partir de seleção manual de extraídas do
 * MESMO import (COMPLETED, PENDING e com gabarito). Promoção e
 * snapshots em 1 transação (repositório).
 */
export async function createExamFromSelection(
  deps: CreateExamDeps,
  session: SessionData | null,
  actorUserId: string,
  input: CreateExamInput,
): Promise<{ id: string }> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  if (!input.title.trim() || !input.course.trim() || !Number.isInteger(input.year)) {
    throw new ExamError(EXAM_ERROR_CODES.INVALID_METADATA, "título, ano e curso são obrigatórios");
  }
  if (input.extractedIds.length === 0) {
    throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "selecione ao menos uma questão");
  }

  const rows = await deps.findExtractedByIds(input.extractedIds);
  if (rows.length !== input.extractedIds.length) {
    throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "questão selecionada não encontrada");
  }
  const importIds = new Set(rows.map((r) => r.importId));
  if (importIds.size !== 1) {
    throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "questões devem vir do mesmo import");
  }
  const imp = await deps.findImportById([...importIds][0]);
  if (!imp || imp.status !== "COMPLETED") {
    throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "import ainda não concluído");
  }
  for (const row of rows) {
    if (row.ignoredReason) {
      throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "seleção contém questão ignorada");
    }
    if (!row.correctLabel) {
      throw new ExamError(EXAM_ERROR_CODES.INVALID_ALTERNATIVES, "toda questão precisa de gabarito (PB06)");
    }
    if (!row.detectedStatement?.trim()) {
      throw new ExamError(EXAM_ERROR_CODES.EMPTY_STATEMENT, "enunciado não pode ser vazio");
    }
  }

  // Ordem = seleção do ADMIN (posição = índice).
  const ordered = [...rows].sort(
    (a, b) => input.extractedIds.indexOf(a.id) - input.extractedIds.indexOf(b.id),
  );
  return deps.createExamFull({
    title: input.title,
    year: input.year,
    course: input.course,
    area: input.area,
    showAnswerKeyAfterSubmission: input.showAnswerKeyAfterSubmission,
    showPerformanceAfterSubmission: input.showPerformanceAfterSubmission,
    createdById: actorUserId,
    questions: ordered.map((row) => ({
      statement: row.detectedStatement!.trim(),
      sourceNumber: row.detectedNumber,
      alternatives: toAlternatives(row.detectedAlternatives).map((a) => ({
        label: a.label,
        content: a.content,
        isCorrect: a.label === row.correctLabel,
      })),
    })),
  });
}
