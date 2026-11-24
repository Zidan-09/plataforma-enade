import "dotenv/config";
import { cleanDatabase } from "../helpers/clean-db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { createExamFromSelection } from "@/modules/exams/application/use-cases/create-exam-from-selection";
import {
  publishExam,
  submitExamForReview,
  unpublishExam,
  updateExam,
} from "@/modules/exams/application/use-cases/exam-lifecycle";
import {
  createExamFull,
  findExamById,
  loadExamForPublish,
  transitionExamStatus,
  updateExamMetadata,
} from "@/modules/exams/infrastructure/exam-repository";
import { findExtractedByIds } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

const examDeps = {
  findExamById: (id: string) => findExamById(id, db),
  loadExamForPublish: (id: string) => loadExamForPublish(id, db),
  transitionStatus: (
    id: string,
    from: "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE",
    to: "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE",
  ) => transitionExamStatus(id, from, to, db),
  updateMetadata: (id: string, input: Parameters<typeof updateExamMetadata>[1]) =>
    updateExamMetadata(id, input, db),
};

const createDeps = {
  findExtractedByIds: (ids: string[]) => findExtractedByIds(ids, db),
  findImportById: (id: string) => findImportById(id, db),
  createExamFull: (
    input: Parameters<typeof createExamFull>[0],
  ) => createExamFull(input, db),
};

async function seedImportWithKeyed(tag: string, keyed: boolean[]) {
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `exam-${tag}-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  if (!adminId) adminId = admin.id;
  const imp = await db.pdfImport.create({
    data: {
      originalFileName: `${tag}.pdf`,
      contentHash: `exam-${tag}-${Date.now().toString(36)}`,
      status: "COMPLETED",
      createdById: admin.id,
    },
  });
  const rows = [];
  let i = 0;
  for (const withKey of keyed) {
    i += 1;
    rows.push(
      await db.extractedQuestion.create({
        data: {
          importId: imp.id,
          detectedNumber: i,
          detectedStatement: `Q${i}?`,
          detectedAlternatives: [
            { label: "A", content: "a" },
            { label: "B", content: "b" },
          ],
          correctLabel: withKey ? "B" : null,
          page: 1,
          method: "TEXT",
          alerts: [],
        },
      }),
    );
  }
  return { imp, rows };
}

const session = () => ({ userId: adminId, role: "ADMIN" as const });

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB07 exams integration (PostgreSQL real)", () => {
  it("cria do seletor, revisa e publica com snapshot congelado", async () => {
    const { rows } = await seedImportWithKeyed("fluxo", [true, true]);
    const created = await createExamFromSelection(
      createDeps,
      session(),
      adminId,
      {
        title: "ENADE Teste",
        year: 2023,
        course: "Sistemas",
        showAnswerKeyAfterSubmission: true,
        showPerformanceAfterSubmission: false,
        extractedIds: rows.map((r) => r.id),
      },
    );

    let exam = await findExamById(created.id, db);
    expect(exam?.status).toBe("DRAFT");

    await submitExamForReview(examDeps, session(), created.id);
    await publishExam(examDeps, session(), created.id);
    exam = await findExamById(created.id, db);
    expect(exam?.status).toBe("PUBLISHED");

    const loaded = await loadExamForPublish(created.id, db);
    expect(loaded?.questions).toHaveLength(2);
    expect(
      loaded?.questions[0].snapshot?.alternatives.filter((a) => a.isCorrect),
    ).toHaveLength(1);

    // RN07: edição posterior no banco não altera o snapshot publicado.
    const link = await db.examQuestion.findFirst({ where: { examId: created.id } });
    await db.question.update({
      where: { id: link!.questionId },
      data: { statement: "ADULTERADO" },
    });
    const reloaded = await loadExamForPublish(created.id, db);
    expect(reloaded?.questions[0].snapshot?.statement).not.toContain("ADULTERADO");
  });

  it("sem gabarito completo a criação é bloqueada", async () => {
    const { rows } = await seedImportWithKeyed("semkey", [true, false]);
    await expect(
      createExamFromSelection(createDeps, session(), adminId, {
        title: "T",
        year: 2023,
        course: "C",
        showAnswerKeyAfterSubmission: false,
        showPerformanceAfterSubmission: false,
        extractedIds: rows.map((r) => r.id),
      }),
    ).rejects.toMatchObject({ code: "INVALID_ALTERNATIVES" });
  });

  it("publicar 2x, editar publicada e STUDENT são bloqueados; retirar funciona", async () => {
    const { rows } = await seedImportWithKeyed("regras", [true]);
    const created = await createExamFromSelection(
      createDeps,
      session(),
      adminId,
      {
        title: "T",
        year: 2024,
        course: "C",
        showAnswerKeyAfterSubmission: false,
        showPerformanceAfterSubmission: false,
        extractedIds: rows.map((r) => r.id),
      },
    );
    await submitExamForReview(examDeps, session(), created.id);
    await publishExam(examDeps, session(), created.id);

    await expect(publishExam(examDeps, session(), created.id)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    await expect(
      updateExam(examDeps, session(), created.id, { title: "Novo" }),
    ).rejects.toMatchObject({ code: "IMMUTABLE_PUBLISHED" });
    await expect(
      publishExam(examDeps, { userId: "stu", role: "STUDENT" }, created.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await unpublishExam(examDeps, session(), created.id);
    expect((await findExamById(created.id, db))?.status).toBe("UNAVAILABLE");
    await updateExam(examDeps, session(), created.id, { title: "Novo título" });
    expect((await findExamById(created.id, db))?.title).toBe("Novo título");
  });
});
