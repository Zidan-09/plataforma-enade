import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/shared/infrastructure/db";

export type ResultRow = {
  position: number;
  selectedLabel: string | null;
  correctLabel: string | null;
};

/**
 * Linhas para divulgação (server-only). Rótulos, nunca ids internos;
 * o chamador decide o que revelar conforme as flags (RN06).
 */
export async function listResultRows(
  attemptId: string,
  client: PrismaClient = prisma,
): Promise<ResultRow[]> {
  const attempt = await client.attempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: {
        include: {
          questions: {
            orderBy: { position: "asc" },
            include: {
              snapshot: {
                include: { alternatives: { select: { id: true, label: true, isCorrect: true } } },
              },
            },
          },
        },
      },
      answers: { include: { selectedAlternative: { select: { id: true, label: true } } } },
    },
  });
  if (!attempt) return [];
  const selectedByQuestion = new Map(
    attempt.answers.map((a) => [a.examQuestionId, a.selectedAlternative?.label ?? null]),
  );
  return attempt.exam.questions.map((q) => {
    const correct = q.snapshot?.alternatives.find((a) => a.isCorrect)?.label ?? null;
    return {
      position: q.position,
      selectedLabel: selectedByQuestion.get(q.id) ?? null,
      correctLabel: correct,
    };
  });
}

export async function findExamFlags(
  examId: string,
  client: PrismaClient = prisma,
) {
  return client.exam.findUnique({
    where: { id: examId },
    select: {
      id: true,
      title: true,
      showAnswerKeyAfterSubmission: true,
      showPerformanceAfterSubmission: true,
    },
  });
}
