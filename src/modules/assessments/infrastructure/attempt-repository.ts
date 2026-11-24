import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/shared/infrastructure/db";

export type AttemptRecord = {
  id: string;
  examId: string;
  studentId: string;
  status: "IN_PROGRESS" | "COMPLETED";
  startedAt: Date;
  submittedAt: Date | null;
};

/**
 * RN03: cria a tentativa única; se já existir (UNIQUE), retoma a
 * existente em vez de falhar. Concorrência resolvida no banco.
 */
export async function findOrCreateAttempt(
  examId: string,
  studentId: string,
  client: PrismaClient = prisma,
): Promise<{ record: AttemptRecord; created: boolean }> {
  const existing = await client.attempt.findUnique({
    where: { studentId_examId: { studentId, examId } },
  });
  if (existing) {
    return { record: toRecord(existing), created: false };
  }
  try {
    const created = await client.attempt.create({
      data: { examId, studentId, status: "IN_PROGRESS" },
    });
    return { record: toRecord(created), created: true };
  } catch {
    // Corrida: outra requisição criou entre a leitura e a escrita.
    const raced = await client.attempt.findUnique({
      where: { studentId_examId: { studentId, examId } },
    });
    if (!raced) throw new Error("falha ao iniciar tentativa");
    return { record: toRecord(raced), created: false };
  }
}

export async function findAttemptById(
  id: string,
  client: PrismaClient = prisma,
) {
  return client.attempt.findUnique({ where: { id } });
}

export async function findAttemptWithScore(
  examId: string,
  studentId: string,
  client: PrismaClient = prisma,
) {
  return client.attempt.findUnique({
    where: { studentId_examId: { studentId, examId } },
  });
}

/**
 * RN04: upsert da resposta (responder + alterar antes de finalizar).
 */
export async function upsertAnswer(
  attemptId: string,
  examQuestionId: string,
  selectedAlternativeId: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.attemptAnswer.upsert({
    where: { attemptId_examQuestionId: { attemptId, examQuestionId } },
    update: { selectedAlternativeId, answeredAt: new Date() },
    create: { attemptId, examQuestionId, selectedAlternativeId },
  });
}

export async function countAnswered(
  attemptId: string,
  client: PrismaClient = prisma,
): Promise<number> {
  return client.attemptAnswer.count({
    where: { attemptId, selectedAlternativeId: { not: null } },
  });
}

export async function countExamQuestions(
  examId: string,
  client: PrismaClient = prisma,
): Promise<number> {
  return client.examQuestion.count({ where: { examId } });
}

export async function listAttemptAnswers(
  attemptId: string,
  client: PrismaClient = prisma,
) {
  return client.attemptAnswer.findMany({ where: { attemptId } });
}

export type ScoringPair = {
  examQuestionId: string;
  selectedAlternativeId: string | null;
  correctAlternativeId: string | null;
};

/**
 * RF10/PB10 (server-only — contém gabarito): pares
 * {resposta, correta do snapshot} em formato adequado ao cálculo
 * (PB11). Nunca expor ao cliente.
 */
export async function listAnswersWithSnapshotKey(
  attemptId: string,
  client: PrismaClient = prisma,
): Promise<ScoringPair[]> {
  const answers = await client.attemptAnswer.findMany({
    where: { attemptId },
    include: {
      examQuestion: {
        include: {
          snapshot: {
            include: {
              alternatives: { select: { id: true, isCorrect: true } },
            },
          },
        },
      },
    },
  });
  return answers.map((a) => ({
    examQuestionId: a.examQuestionId,
    selectedAlternativeId: a.selectedAlternativeId,
    correctAlternativeId:
      a.examQuestion.snapshot?.alternatives.find((alt) => alt.isCorrect)?.id ?? null,
  }));
}

/** Persiste o score uma única vez (backfill se já concluída sem score). */
export async function persistScoreIfAbsent(
  attemptId: string,
  score: number,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.attempt.updateMany({
    where: { id: attemptId, score: null },
    data: { score },
  });
}

/** RN05: finalização idempotente (condicional ao status). */
export async function completeAttempt(
  attemptId: string,
  client: PrismaClient = prisma,
): Promise<boolean> {
  const result = await client.attempt.updateMany({
    where: { id: attemptId, status: "IN_PROGRESS" },
    data: { status: "COMPLETED", submittedAt: new Date() },
  });
  return result.count === 1;
}

function toRecord(a: {
  id: string;
  examId: string;
  studentId: string;
  status: string;
  startedAt: Date;
  submittedAt: Date | null;
}): AttemptRecord {
  return {
    id: a.id,
    examId: a.examId,
    studentId: a.studentId,
    status: a.status as AttemptRecord["status"],
    startedAt: a.startedAt,
    submittedAt: a.submittedAt,
  };
}
