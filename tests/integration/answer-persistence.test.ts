import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { cleanDatabase } from "../helpers/clean-db";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { createExamFull } from "@/modules/exams/infrastructure/exam-repository";
import {
  completeAttempt,
  findOrCreateAttempt,
  listAnswersWithSnapshotKey,
  listAttemptAnswers,
  persistScoreIfAbsent,
  upsertAnswer,
} from "@/modules/assessments/infrastructure/attempt-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

async function seedStudent(tag: string) {
  return db.user.create({
    data: {
      name: "Aluno",
      email: `pb10-${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "STUDENT",
    },
  });
}

async function seedExam(tag: string) {
  const exam = await createExamFull(
    {
      title: `Prova ${tag}`,
      year: 2023,
      course: "Sistemas",
      showAnswerKeyAfterSubmission: false,
      showPerformanceAfterSubmission: false,
      createdById: adminId,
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
  await db.exam.update({ where: { id: exam.id }, data: { status: "PUBLISHED" } });
  return exam;
}

async function snapshotAlternatives(examId: string) {
  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { snapshot: { include: { alternatives: true } } },
      },
    },
  });
  return exam!.questions.map((q) => ({
    examQuestionId: q.id,
    alternatives: q.snapshot!.alternatives,
  }));
}

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `pb10adm-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  adminId = admin.id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB10 answer persistence (PostgreSQL real / RF10)", () => {
  it("pares resposta-correta vêm do snapshot em formato de cálculo", async () => {
    const student = await seedStudent("pares");
    const exam = await seedExam("pares");
    const { record: attempt } = await findOrCreateAttempt(exam.id, student.id, db);
    const [q1, q2] = await snapshotAlternatives(exam.id);
    const alt = (q: (typeof q1), label: string) =>
      q.alternatives.find((a) => a.label === label)!.id;

    await upsertAnswer(attempt.id, q1.examQuestionId, alt(q1, "A"), db);
    await upsertAnswer(attempt.id, q2.examQuestionId, alt(q2, "A"), db);

    const pairs = await listAnswersWithSnapshotKey(attempt.id, db);
    expect(pairs).toHaveLength(2);
    const byQ = new Map(pairs.map((p) => [p.examQuestionId, p]));
    // Q1 correta=A e marcou A; Q2 correta=B e marcou A.
    expect(byQ.get(q1.examQuestionId)?.selectedAlternativeId).toBe(alt(q1, "A"));
    expect(byQ.get(q1.examQuestionId)?.correctAlternativeId).toBe(alt(q1, "A"));
    expect(byQ.get(q2.examQuestionId)?.correctAlternativeId).toBe(alt(q2, "B"));
  });

  it("respostas mantidas após finalização; última vence; isolamento entre alunos", async () => {
    const exam = await seedExam("retencao");
    const s1 = await seedStudent("s1");
    const s2 = await seedStudent("s2");
    const a1 = (await findOrCreateAttempt(exam.id, s1.id, db)).record;
    const a2 = (await findOrCreateAttempt(exam.id, s2.id, db)).record;
    const [q1] = await snapshotAlternatives(exam.id);
    const alt = (label: string) => q1.alternatives.find((a) => a.label === label)!.id;

    await upsertAnswer(a1.id, q1.examQuestionId, alt("A"), db);
    await upsertAnswer(a1.id, q1.examQuestionId, alt("B"), db);
    await upsertAnswer(a2.id, q1.examQuestionId, alt("A"), db);
    await completeAttempt(a1.id, db);

    const answers = await listAttemptAnswers(a1.id, db);
    expect(answers.filter((a) => a.examQuestionId === q1.examQuestionId)).toHaveLength(1);
    expect(answers[0].selectedAlternativeId).toBe(alt("B"));

    const pairs2 = await listAnswersWithSnapshotKey(a2.id, db);
    expect(pairs2[0].selectedAlternativeId).toBe(alt("A"));
  });

  it("RN07: edição no banco não altera os pares do snapshot", async () => {
    const exam = await seedExam("rn07");
    const student = await seedStudent("rn07");
    const { record: attempt } = await findOrCreateAttempt(exam.id, student.id, db);
    const [q1] = await snapshotAlternatives(exam.id);
    const altA = q1.alternatives.find((a) => a.label === "A")!.id;
    await upsertAnswer(attempt.id, q1.examQuestionId, altA, db);

    const link = await db.examQuestion.findFirst({ where: { examId: exam.id } });
    await db.question.update({
      where: { id: link!.questionId },
      data: { statement: "ADULTERADO" },
    });

    const pairs = await listAnswersWithSnapshotKey(attempt.id, db);
    expect(pairs[0].correctAlternativeId).toBe(altA);
  });

  it("score persiste uma única vez", async () => {
    const exam = await seedExam("score");
    const student = await seedStudent("score");
    const { record: attempt } = await findOrCreateAttempt(exam.id, student.id, db);
    await persistScoreIfAbsent(attempt.id, 50, db);
    await persistScoreIfAbsent(attempt.id, 100, db);
    const stored = await db.attempt.findUnique({ where: { id: attempt.id } });
    expect(stored?.score).toBe(50);
  });
});
