import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { cleanDatabase } from "../helpers/clean-db";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { saveAnswer } from "@/modules/assessments/application/use-cases/save-answer";
import { submitAttempt } from "@/modules/assessments/application/use-cases/submit-attempt";
import { getAttemptResult } from "@/modules/results/application/queries/get-attempt-result";
import {
  completeAttempt,
  countAnswered,
  countExamQuestions,
  findAttemptById,
  findOrCreateAttempt,
  listAnswersWithSnapshotKey,
  persistScoreIfAbsent,
  upsertAnswer,
} from "@/modules/assessments/infrastructure/attempt-repository";
import {
  findExamFlags,
  listResultRows,
} from "@/modules/results/infrastructure/result-repository";
import { createExamFull } from "@/modules/exams/infrastructure/exam-repository";
import {
  alternativeBelongsToSnapshot,
  findExamQuestionById,
} from "@/modules/exams/infrastructure/exam-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let studentId: string;
let examId: string;

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `result-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  const student = await db.user.create({
    data: {
      name: "Aluno",
      email: `res-aluno-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "STUDENT",
    },
  });
  studentId = student.id;

  const exam = await createExamFull(
    {
      title: "Prova Corrigida",
      year: 2023,
      course: "Sistemas",
      showAnswerKeyAfterSubmission: true,
      showPerformanceAfterSubmission: true,
      createdById: admin.id,
      questions: [
        {
          statement: "Q1?",
          sourceNumber: 1,
          alternatives: [
            { label: "A", content: "certa", isCorrect: true },
            { label: "B", content: "errada", isCorrect: false },
          ],
        },
        {
          statement: "Q2?",
          sourceNumber: 2,
          alternatives: [
            { label: "A", content: "errada", isCorrect: false },
            { label: "B", content: "certa", isCorrect: true },
          ],
        },
      ],
    },
    db,
  );
  examId = exam.id;
  await db.exam.update({ where: { id: exam.id }, data: { status: "PUBLISHED" } });
});

afterAll(async () => {
  await db.$disconnect();
});

const s = () => ({ userId: studentId, role: "STUDENT" as const });

const saveDeps = {
  findAttempt: (id: string) => findAttemptById(id, db),
  findExamQuestion: (id: string) => findExamQuestionById(id, db),
  alternativeBelongsToSnapshot: (a: string, snap: string) =>
    alternativeBelongsToSnapshot(a, snap, db),
  upsertAnswer: (a: string, q: string, alt: string) => upsertAnswer(a, q, alt, db),
};
const submitDeps = {
  findAttempt: (id: string) => findAttemptById(id, db),
  countAnswered: (id: string) => countAnswered(id, db),
  countExamQuestions: (id: string) => countExamQuestions(id, db),
  completeAttempt: (id: string) => completeAttempt(id, db),
  listScoringPairs: (id: string) => listAnswersWithSnapshotKey(id, db),
  persistScore: (id: string, score: number) => persistScoreIfAbsent(id, score, db),
};
const resultDeps = {
  findAttempt: (id: string) => findAttemptById(id, db),
  findExamFlags: (id: string) => findExamFlags(id, db),
  listResultRows: (id: string) => listResultRows(id, db),
};

describe("PB11 results integration (PostgreSQL real)", () => {
  it("corrige no submit (1 certa/1 errada → 50) e divulga por flags", async () => {
    const { record: attempt } = await findOrCreateAttempt(examId, studentId, db);
    const snap = await db.exam.findUnique({
      where: { id: examId },
      include: {
        questions: {
          orderBy: { position: "asc" },
          include: { snapshot: { include: { alternatives: true } } },
        },
      },
    });
    if (!snap) throw new Error("exam snapshot missing");
    const [q1, q2] = snap.questions;
    const alt = (
      q: (typeof snap.questions)[number],
      label: string,
    ) => q.snapshot!.alternatives.find((a) => a.label === label)!.id;

    // Q1 certa (A), Q2 errada (A quando a correta é B).
    await saveAnswer(saveDeps, s(), {
      attemptId: attempt.id,
      examQuestionId: q1.id,
      alternativeId: alt(q1, "A"),
    });
    await saveAnswer(saveDeps, s(), {
      attemptId: attempt.id,
      examQuestionId: q2.id,
      alternativeId: alt(q2, "A"),
    });
    await submitAttempt(submitDeps, s(), attempt.id);

    const stored = await findAttemptById(attempt.id, db);
    expect(stored?.status).toBe("COMPLETED");
    expect(stored?.score).toBe(50);

    const result = await getAttemptResult(resultDeps, s(), attempt.id);
    expect(result.performance).toEqual({ correct: 1, total: 2, scorePct: 50 });
    expect(result.answerKey).toHaveLength(2);
    expect(result.answerKey?.[1]).toMatchObject({
      position: 2,
      selectedLabel: "A",
      correctLabel: "B",
      hit: false,
    });

    // RN07: edição no banco não muda a correção do snapshot.
    await db.question.update({
      where: { id: q1.questionId },
      data: { statement: "ADULTERADO" },
    });
    const after = await getAttemptResult(resultDeps, s(), attempt.id);
    expect(after.performance?.scorePct).toBe(50);
  });

  it("flags desligadas escondem cada bloco e aluno alheio é bloqueado", async () => {
    await db.exam.update({
      where: { id: examId },
      data: { showAnswerKeyAfterSubmission: false, showPerformanceAfterSubmission: false },
    });
    const attempt = await db.attempt.findUnique({
      where: { studentId_examId: { studentId, examId } },
    });
    const hidden = await getAttemptResult(resultDeps, s(), attempt!.id);
    expect(hidden.performance).toBeUndefined();
    expect(hidden.answerKey).toBeUndefined();

    await expect(
      getAttemptResult(resultDeps, { userId: "outro", role: "STUDENT" }, attempt!.id),
    ).rejects.toMatchObject({ code: "ATTEMPT_NOT_FOUND" });

    // Duplo submit não recalcula nem duplica.
    await submitAttempt(submitDeps, s(), attempt!.id);
    expect((await findAttemptById(attempt!.id, db))?.score).toBe(50);
  });
});
