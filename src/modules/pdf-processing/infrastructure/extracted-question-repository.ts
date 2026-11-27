import { prisma } from "@/shared/infrastructure/db";
import type { PrismaClient } from "@prisma/client";

export type ExtractedRowInput = {
  detectedNumber: number | null;
  statement: string;
  alternatives: { label: string; content: string }[];
  page: number;
  method: "TEXT" | "OCR";
  ignoredReason: "NON_TEXTUAL_CONTENT" | null;
  alerts: string[];
};

/**
 * Persiste o resultado intermediário da extração (RN08: concluído não
 * equivale a revisado). Apaga linhas anteriores para retry idempotente.
 */
export async function replaceExtractedQuestions(
  importId: string,
  rows: ExtractedRowInput[],
  client: PrismaClient = prisma,
): Promise<number> {
  await client.extractedQuestion.deleteMany({ where: { importId } });
  if (rows.length === 0) return 0;
  await client.extractedQuestion.createMany({
    data: rows.map((r) => ({
      importId,
      detectedNumber: r.detectedNumber,
      detectedStatement: r.statement || null,
      detectedAlternatives: r.alternatives,
      page: r.page,
      method: r.method,
      reviewStatus: r.ignoredReason ? "IGNORED" : "PENDING",
      ignoredReason: r.ignoredReason,
      alerts: r.alerts,
    })),
  });
  return rows.length;
}

export async function listExtractedByImport(
  importId: string,
  client: PrismaClient = prisma,
) {
  return client.extractedQuestion.findMany({
    where: { importId },
    orderBy: [{ page: "asc" }, { detectedNumber: "asc" }],
  });
}

export async function findExtractedById(
  id: string,
  client: PrismaClient = prisma,
) {
  return client.extractedQuestion.findUnique({ where: { id } });
}

export async function findExtractedByIds(
  ids: string[],
  client: PrismaClient = prisma,
) {
  if (ids.length === 0) return [];
  return client.extractedQuestion.findMany({ where: { id: { in: ids } } });
}

/**
 * RF06: registra a alternativa correta (set substitui; troca liberada).
 */
export async function setExtractedAnswerKey(
  id: string,
  label: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.extractedQuestion.update({
    where: { id },
    data: { correctLabel: label },
  });
}

/**
 * RF05b: remoção definitiva de questão extraída na revisão.
 */
export async function deleteExtractedById(
  id: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.extractedQuestion.delete({ where: { id } });
}

/**
 * Para o PB07/RN01: pendentes sem gabarito em 1 query.
 */
export async function countMissingAnswerKey(
  importId: string,
  client: PrismaClient = prisma,
): Promise<number> {
  return client.extractedQuestion.count({
    where: { importId, ignoredReason: null, correctLabel: null },
  });
}

/**
 * RF05: correção manual do intermediário (nunca do banco oficial).
 */
export async function updateExtractedQuestion(
  id: string,
  input: {
    detectedNumber: number | null;
    statement: string;
    alternatives: { label: string; content: string }[];
  },
  client: PrismaClient = prisma,
): Promise<void> {
  await client.extractedQuestion.update({
    where: { id },
    data: {
      detectedNumber: input.detectedNumber,
      detectedStatement: input.statement,
      detectedAlternatives: input.alternatives,
    },
  });
}
