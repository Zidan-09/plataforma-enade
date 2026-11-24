import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;

beforeAll(() => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
});

afterAll(async () => {
  await db.$disconnect();
});

async function clean() {
  await db.session.deleteMany();
  await db.attemptAnswer.deleteMany();
  await db.attempt.deleteMany();
  await db.examSnapshotAlternative.deleteMany();
  await db.examQuestionSnapshot.deleteMany();
  await db.examQuestion.deleteMany();
  await db.alternative.deleteMany();
  await db.question.deleteMany();
  await db.exam.deleteMany();
  await db.userExamCreated.deleteMany();
  await db.user.deleteMany();
}

describe("PB12 persistence (PostgreSQL real)", () => {
  it("writes and reads user -> exam -> question -> alternatives", async () => {
    await clean();
    const suffix = Date.now().toString(36);

    const admin = await db.user.create({
      data: {
        name: "Admin Teste",
        email: `admin-${suffix}@example.com`,
        passwordHash: "argon2id$test-hash",
        role: "ADMIN",
      },
    });

    const exam = await db.exam.create({
      data: {
        title: "ENADE Teste",
        year: 2023,
        course: "Sistemas",
        status: "DRAFT",
        createdById: admin.id,
      },
    });
    await db.userExamCreated.create({
      data: { userId: admin.id, examId: exam.id },
    });

    const question = await db.question.create({
      data: {
        statement: "Enunciado textual?",
        alternatives: {
          create: [
            { label: "A", content: "alt A", isCorrect: false },
            { label: "B", content: "alt B", isCorrect: true },
          ],
        },
      },
      include: { alternatives: true },
    });

    await db.examQuestion.create({
      data: { examId: exam.id, questionId: question.id, position: 1 },
    });

    const reloaded = await db.exam.findUnique({
      where: { id: exam.id },
      include: {
        questions: {
          include: { question: { include: { alternatives: true } } },
        },
      },
    });

    expect(reloaded?.questions).toHaveLength(1);
    expect(
      reloaded?.questions[0].question.alternatives.filter((a) => a.isCorrect),
    ).toHaveLength(1);
  });

  it("enforces UNIQUE(user.email)", async () => {
    await clean();
    const email = `dup-${Date.now().toString(36)}@example.com`;
    await db.user.create({
      data: { name: "U1", email, passwordHash: "h", role: "STUDENT" },
    });
    await expect(
      db.user.create({
        data: { name: "U2", email, passwordHash: "h", role: "STUDENT" },
      }),
    ).rejects.toThrow();
  });

  it("enforces UNIQUE(attempt.studentId, examId) — RN03", async () => {
    await clean();
    const suffix = Date.now().toString(36);
    const student = await db.user.create({
      data: {
        name: "Aluno",
        email: `aluno-${suffix}@example.com`,
        passwordHash: "h",
        role: "STUDENT",
      },
    });
    const admin = await db.user.create({
      data: {
        name: "Admin",
        email: `admin2-${suffix}@example.com`,
        passwordHash: "h",
        role: "ADMIN",
      },
    });
    const exam = await db.exam.create({
      data: {
        title: "Prova X",
        year: 2024,
        course: "CS",
        status: "PUBLISHED",
        createdById: admin.id,
      },
    });
    await db.attempt.create({
      data: { examId: exam.id, studentId: student.id },
    });
    await expect(
      db.attempt.create({
        data: { examId: exam.id, studentId: student.id },
      }),
    ).rejects.toThrow();
  });

  it("enforces UNIQUE(examQuestion.examId, position)", async () => {
    await clean();
    const suffix = Date.now().toString(36);
    const admin = await db.user.create({
      data: {
        name: "Admin",
        email: `a-${suffix}@example.com`,
        passwordHash: "h",
        role: "ADMIN",
      },
    });
    const exam = await db.exam.create({
      data: {
        title: "P",
        year: 2024,
        course: "CS",
        status: "DRAFT",
        createdById: admin.id,
      },
    });
    const q1 = await db.question.create({ data: { statement: "Q1" } });
    const q2 = await db.question.create({ data: { statement: "Q2" } });
    await db.examQuestion.create({
      data: { examId: exam.id, questionId: q1.id, position: 1 },
    });
    await expect(
      db.examQuestion.create({
        data: { examId: exam.id, questionId: q2.id, position: 1 },
      }),
    ).rejects.toThrow();
  });
});
