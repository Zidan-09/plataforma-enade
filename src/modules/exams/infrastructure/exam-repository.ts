import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/shared/infrastructure/db";

type Tx = Prisma.TransactionClient;

export type ExamRecord = {
  id: string;
  title: string;
  year: number;
  course: string;
  area: string | null;
  status: string;
  showAnswerKeyAfterSubmission: boolean;
  showPerformanceAfterSubmission: boolean;
  publishedAt: Date | null;
};

export type PromotionQuestion = {
  statement: string;
  sourceNumber: number | null;
  alternatives: { label: string; content: string; isCorrect: boolean }[];
};

/**
 * Cria prova DRAFT + banco oficial + ExamQuestions + snapshots
 * imutáveis em 1 transação. O snapshot copia o conteúdo vigente:
 * edições futuras no banco não o alteram (RN07).
 */
export async function createExamFull(
  input: {
    title: string;
    year: number;
    course: string;
    area?: string;
    showAnswerKeyAfterSubmission: boolean;
    showPerformanceAfterSubmission: boolean;
    createdById: string;
    questions: PromotionQuestion[];
  },
  client: PrismaClient = prisma,
): Promise<ExamRecord> {
  return client.$transaction(async (tx: Tx) => {
    const exam = await tx.exam.create({
      data: {
        title: input.title.trim(),
        year: input.year,
        course: input.course.trim(),
        area: input.area?.trim() || null,
        status: "DRAFT",
        showAnswerKeyAfterSubmission: input.showAnswerKeyAfterSubmission,
        showPerformanceAfterSubmission: input.showPerformanceAfterSubmission,
        createdById: input.createdById,
      },
    });
    await tx.userExamCreated.create({
      data: { userId: input.createdById, examId: exam.id },
    });

    let position = 0;
    for (const q of input.questions) {
      position += 1;
      const question = await tx.question.create({
        data: {
          statement: q.statement,
          sourceNumber: q.sourceNumber,
          reviewStatus: "APPROVED",
          alternatives: {
            create: q.alternatives.map((a) => ({
              label: a.label,
              content: a.content,
              isCorrect: a.isCorrect,
            })),
          },
        },
        include: { alternatives: true },
      });
      const examQuestion = await tx.examQuestion.create({
        data: { examId: exam.id, questionId: question.id, position },
      });
      await tx.examQuestionSnapshot.create({
        data: {
          examQuestionId: examQuestion.id,
          statement: question.statement,
          sourceNumber: question.sourceNumber,
          position,
          alternatives: {
            create: question.alternatives.map((a) => ({
              label: a.label,
              content: a.content,
              isCorrect: a.isCorrect,
            })),
          },
        },
      });
    }
    return toRecord(exam);
  });
}

export async function findExamById(
  id: string,
  client: PrismaClient = prisma,
) {
  return client.exam.findUnique({ where: { id } });
}

/** Prova com snapshots congelados (leitura para publicar e avaliar). */
export async function loadExamForPublish(
  id: string,
  client: PrismaClient = prisma,
) {
  return client.exam.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: {
          snapshot: { include: { alternatives: true } },
        },
      },
    },
  });
}

export async function listExams(client: PrismaClient = prisma) {
  return client.exam.findMany({ orderBy: { createdAt: "desc" } });
}

export async function findPublishedExamById(
  id: string,
  client: PrismaClient = prisma,
) {
  return client.exam.findUnique({ where: { id } });
}

export async function findExamQuestionById(
  id: string,
  client: PrismaClient = prisma,
) {
  const row = await client.examQuestion.findUnique({
    where: { id },
    include: { snapshot: { select: { id: true } } },
  });
  if (!row) return null;
  return { id: row.id, examId: row.examId, snapshotId: row.snapshot?.id ?? null };
}

export async function alternativeBelongsToSnapshot(
  alternativeId: string,
  snapshotId: string,
  client: PrismaClient = prisma,
): Promise<boolean> {
  const count = await client.examSnapshotAlternative.count({
    where: { id: alternativeId, snapshotId },
  });
  return count === 1;
}

/**
 * Snapshot para o aluno: enunciado + alternativas SEM isCorrect.
 */
export async function loadExamSnapshotForStudent(
  examId: string,
  client: PrismaClient = prisma,
) {
  const exam = await client.exam.findUnique({
    where: { id: examId },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: {
          snapshot: {
            include: {
              alternatives: {
                orderBy: { label: "asc" },
                select: { id: true, label: true, content: true },
              },
            },
          },
        },
      },
    },
  });
  if (!exam) return null;
  return {
    id: exam.id,
    title: exam.title,
    questions: exam.questions.flatMap((q) =>
      q.snapshot
        ? [
            {
              examQuestionId: q.id,
              position: q.position,
              statement: q.snapshot.statement,
              alternatives: q.snapshot.alternatives,
            },
          ]
        : [],
    ),
  };
}

/**
 * RF08/RN02: somente PUBLISHED, mais recentes primeiro. Sem
 * alternativas/gabarito — só contagem para a lista do aluno.
 */
export async function listPublishedExams(
  client: PrismaClient = prisma,
): Promise<
  {
    id: string;
    title: string;
    year: number;
    course: string;
    area: string | null;
    publishedAt: Date | null;
    questionCount: number;
  }[]
> {
  const rows = await client.exam.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    include: { _count: { select: { questions: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    year: r.year,
    course: r.course,
    area: r.area,
    publishedAt: r.publishedAt,
    questionCount: r._count.questions,
  }));
}

/** Transição condicional: 0 linhas = status mudou sob concorrência. */
export async function transitionExamStatus(
  id: string,
  from: "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE",
  to: "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE",
  client: PrismaClient = prisma,
): Promise<boolean> {
  const result = await client.exam.updateMany({
    where: { id, status: from },
    data: {
      status: to,
      publishedAt: to === "PUBLISHED" ? new Date() : undefined,
    },
  });
  return result.count === 1;
}

export async function updateExamMetadata(
  id: string,
  input: {
    title?: string;
    year?: number;
    course?: string;
    area?: string | null;
    showAnswerKeyAfterSubmission?: boolean;
    showPerformanceAfterSubmission?: boolean;
  },
  client: PrismaClient = prisma,
): Promise<void> {
  await client.exam.update({ where: { id }, data: input });
}

function toRecord(exam: {
  id: string;
  title: string;
  year: number;
  course: string;
  area: string | null;
  status: string;
  showAnswerKeyAfterSubmission: boolean;
  showPerformanceAfterSubmission: boolean;
  publishedAt: Date | null;
}): ExamRecord {
  return {
    id: exam.id,
    title: exam.title,
    year: exam.year,
    course: exam.course,
    area: exam.area,
    status: exam.status,
    showAnswerKeyAfterSubmission: exam.showAnswerKeyAfterSubmission,
    showPerformanceAfterSubmission: exam.showPerformanceAfterSubmission,
    publishedAt: exam.publishedAt,
  };
}
