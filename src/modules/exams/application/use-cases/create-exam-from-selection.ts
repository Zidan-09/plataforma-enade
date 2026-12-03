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
  findImportById: (id: string) => Promise<{
    id: string;
    status: string;
    createdAt: Date;
    originalFileName: string;
  } | null>;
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
 * RF07: cria prova DRAFT a partir de seleção manual de extraídas de um
 * ou mais imports (todos COMPLETED e com gabarito). Promoção e
 * snapshots em 1 transação (repositório). Ordem final: blocos por
 * import (criação antiga→recente), número crescente dentro do bloco.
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
  const importIds = [...new Set(rows.map((r) => r.importId))];
  const imports = [];
  for (const importId of importIds) {
    const imp = await deps.findImportById(importId);
    if (!imp || imp.status !== "COMPLETED") {
      throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "import ainda não concluído");
    }
    imports.push(imp);
  }
  const importsById = new Map(imports.map((imp) => [imp.id, imp]));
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
    const labels = toAlternatives(row.detectedAlternatives).map((a) => a.label);
    const dup = labels.find((l, i) => labels.indexOf(l) !== i);
    if (dup) {
      const imp = importsById.get(row.importId);
      const where = `questão ${row.detectedNumber ?? "?"}${imp ? ` (${imp.originalFileName})` : ""}`;
      throw new ExamError(
        EXAM_ERROR_CODES.INVALID_ALTERNATIVES,
        `${where} tem alternativa repetida (${dup}): corrija na revisão`,
      );
    }
  }

  // Ordem = blocos por import (criação antiga→recente), número crescente
  // no bloco (nulas por último). Determinística e coberta por teste.
  imports.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const byImport = new Map(imports.map((imp) => [imp.id, [] as typeof rows]));
  for (const row of rows) {
    byImport.get(row.importId)?.push(row);
  }
  const byNumber = (a: { detectedNumber: number | null }, b: { detectedNumber: number | null }) => {
    if (a.detectedNumber == null) return 1;
    if (b.detectedNumber == null) return -1;
    return a.detectedNumber - b.detectedNumber;
  };
  for (const list of byImport.values()) {
    list.sort(byNumber);
  }
  const ordered = imports.flatMap((imp) => byImport.get(imp.id) ?? []);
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
