import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { cleanDatabase } from "../helpers/clean-db";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { startAttempt } from "@/modules/assessments/application/use-cases/start-attempt";
import { saveAnswer } from "@/modules/assessments/application/use-cases/save-answer";
import { submitAttempt } from "@/modules/assessments/application/use-cases/submit-attempt";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";
import {
  completeAttempt,
  countAnswered,
  countExamQuestions,
  findAttemptById,
  findOrCreateAttempt,
  listAnswersWithSnapshotKey,
  listAttemptAnswers,
  persistScoreIfAbsent,
  upsertAnswer,
} from "@/modules/assessments/infrastructure/attempt-repository";
import { createExamFull } from "@/modules/exams/infrastructure/exam-repository";
import {
  alternativeBelongsToSnapshot,
  findExamQuestionById,
  findPublishedExamById,
  loadExamSnapshotForStudent,
} from "@/modules/exams/infrastructure/exam-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;
let studentId: string;
let examId: string;

const question = (n: number) => ({
  statement: `Q${n}?`,
  sourceNumber: n,
  alternatives: [
    { label: "A", content: "a", isCorrect: n % 2 === 0 },
    { label: "B", content: "b", isCorrect: n % 2 !== 0 },
  ],
});

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `assess-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  adminId = admin.id;
  const student = await db.user.create({
    data: {
      name: "Aluno",
      email: `aluno-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "STUDENT",
    },
  });
  studentId = student.id;
  const exam = await createExamFull(
    {
      title: "Prova Aluno",
      year: 2023,
      course: "Sistemas",
      showAnswerKeyAfterSubmission: false,
      showPerformanceAfterSubmission: false,
      createdById: admin.id,
      questions: [question(1), question(2)],
    },
    db,
  );
  examId = exam.id;
  await db.exam.update({ where: { id: exam.id }, data: { status: "PUBLISHED" } });
});

afterAll(async () => {
  await db.$disconnect();
});

const studentSession = () => ({ userId: studentId, role: "STUDENT" as const });

const startDeps = {
  findPublishedExam: (id: string) => findPublishedExamById(id, db),
  findOrCreateAttempt: (e: string, s: string) => findOrCreateAttempt(e, s, db),
};
const saveDeps = {
  findAttempt: (id: string) => findAttemptById(id, db),
  findExamQuestion: (id: string) => findExamQuestionById(id, db),
  alternativeBelongsToSnapshot: (a: string, s: string) => alternativeBelongsToSnapshot(a, s, db),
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
const viewDeps = {
  findAttempt: (id: string) => findAttemptById(id, db),
  loadExamSnapshot: (id: string) => loadExamSnapshotForStudent(id, db),
  listAnswers: (id: string) => listAttemptAnswers(id, db),
};

describe("PB09 answer flow integration (PostgreSQL real)", () => {
  it("inicia, retoma sem duplicar e responde 1 por 1", async () => {
    const first = await startAttempt(startDeps, studentSession(), examId);
    expect(first.resumed).toBe(false);
    const second = await startAttempt(startDeps, studentSession(), examId);
    expect(second).toEqual({ attemptId: first.attemptId, resumed: true });

    const view = await getAttemptView(viewDeps, studentSession(), first.attemptId);
    expect(view.total).toBe(2);
    expect(JSON.stringify(view)).not.toContain("isCorrect");

    const [q1, q2] = view.questions;
    await saveAnswer(saveDeps, studentSession(), {
      attemptId: first.attemptId,
      examQuestionId: q1.examQuestionId,
      alternativeId: q1.alternatives[0].id,
    });
    // Altera a resposta antes de finalizar.
    await saveAnswer(saveDeps, studentSession(), {
      attemptId: first.attemptId,
      examQuestionId: q1.examQuestionId,
      alternativeId: q1.alternatives[1].id,
    });
    await saveAnswer(saveDeps, studentSession(), {
      attemptId: first.attemptId,
      examQuestionId: q2.examQuestionId,
      alternativeId: q2.alternatives[0].id,
    });

    const answered = await getAttemptView(viewDeps, studentSession(), first.attemptId);
    expect(answered.answeredCount).toBe(2);
    expect(
      answered.questions.find((q) => q.examQuestionId === q1.examQuestionId)
        ?.selectedAlternativeId,
    ).toBe(q1.alternatives[1].id);

    const done = await submitAttempt(submitDeps, studentSession(), first.attemptId);
    expect(done).toEqual({ completed: true });
    // Idempotente.
    await expect(submitAttempt(submitDeps, studentSession(), first.attemptId)).resolves.toEqual({
      completed: true,
    });
    // Imutável após conclusão.
    await expect(
      saveAnswer(saveDeps, studentSession(), {
        attemptId: first.attemptId,
        examQuestionId: q1.examQuestionId,
        alternativeId: q1.alternatives[0].id,
      }),
    ).rejects.toMatchObject({ code: "ATTEMPT_FINISHED" });
  });

  it("rejeita cruzadas, não-publicada e entrega incompleta", async () => {
    const other = await createExamFull(
      {
        title: "Outra",
        year: 2024,
        course: "C",
        showAnswerKeyAfterSubmission: false,
        showPerformanceAfterSubmission: false,
        createdById: adminId,
        questions: [question(9)],
      },
      db,
    );
    // DRAFT: não inicia.
    await expect(startAttempt(startDeps, studentSession(), other.id)).rejects.toMatchObject({
      code: "EXAM_NOT_PUBLISHED",
    });

    // Nova tentativa da prova publicada para outro aluno testar cruzadas.
    const student2 = await db.user.create({
      data: {
        name: "Aluno 2",
        email: `aluno2-${Date.now().toString(36)}@example.com`,
        passwordHash: await hashPassword("segredo123"),
        role: "STUDENT",
      },
    });
    const s2 = { userId: student2.id, role: "STUDENT" as const };
    const started = await startAttempt(startDeps, s2, examId);
    const view = await getAttemptView(viewDeps, s2, started.attemptId);

    const foreignQ = await db.examQuestion.findFirst({ where: { examId: other.id } });
    await expect(
      saveAnswer(saveDeps, s2, {
        attemptId: started.attemptId,
        examQuestionId: foreignQ!.id,
        alternativeId: view.questions[0].alternatives[0].id,
      }),
    ).rejects.toMatchObject({ code: "FOREIGN_QUESTION" });

    await expect(
      saveAnswer(saveDeps, s2, {
        attemptId: started.attemptId,
        examQuestionId: view.questions[0].examQuestionId,
        alternativeId: "alt-que-nao-existe",
      }),
    ).rejects.toMatchObject({ code: "FOREIGN_ALTERNATIVE" });

    // Só 1 de 2 respondidas: entrega bloqueada.
    await saveAnswer(saveDeps, s2, {
      attemptId: started.attemptId,
      examQuestionId: view.questions[0].examQuestionId,
      alternativeId: view.questions[0].alternatives[0].id,
    });
    await expect(submitAttempt(submitDeps, s2, started.attemptId)).rejects.toMatchObject({
      code: "INCOMPLETE_ANSWERS",
    });
  });
});
