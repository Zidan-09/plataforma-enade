import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { updateExtractedQuestion } from "@/modules/pdf-processing/application/use-cases/update-extracted-question";
import {
  findExtractedById,
  updateExtractedQuestion as persistEdit,
} from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import {
  findImportById,
  markImportReviewed,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

const repo = {
  findExtractedById: (id: string) => findExtractedById(id, db),
  findImportById: (id: string) => findImportById(id, db),
  updateExtracted: (
    id: string,
    input: Parameters<typeof persistEdit>[1],
  ) => persistEdit(id, input, db),
};

async function seedExtracted(tag: string, ignored: boolean) {
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `edit-${tag}-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  if (!adminId) adminId = admin.id;
  const imp = await db.pdfImport.create({
    data: {
      originalFileName: `${tag}.pdf`,
      contentHash: `hash-${tag}-${Date.now().toString(36)}`,
      status: "COMPLETED",
      createdById: admin.id,
    },
  });
  const row = await db.extractedQuestion.create({
    data: {
      importId: imp.id,
      detectedNumber: 1,
      detectedStatement: "Original?",
      detectedAlternatives: [
        { label: "A", content: "a" },
        { label: "B", content: "b" },
      ],
      page: 1,
      method: "TEXT",
      reviewStatus: ignored ? "IGNORED" : "PENDING",
      ignoredReason: ignored ? "NON_TEXTUAL_CONTENT" : null,
      alerts: [],
    },
  });
  return { admin, imp, row };
}

beforeAll(() => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB05 editing integration (PostgreSQL real)", () => {
  it("ADMIN corrige número, enunciado e alternativas com inclusão/exclusão", async () => {
    const { imp, row } = await seedExtracted("edit-ok", false);

    await updateExtractedQuestion(
      repo,
      { userId: adminId, role: "ADMIN" },
      row.id,
      {
        detectedNumber: 7,
        statement: "Enunciado corrigido?",
        alternatives: [
          { label: "A", content: "nova A" },
          { label: "C", content: "nova C" },
          { label: "D", content: "nova D" },
        ],
      },
    );

    const reloaded = await findExtractedById(row.id, db);
    expect(reloaded?.detectedNumber).toBe(7);
    expect(reloaded?.detectedStatement).toBe("Enunciado corrigido?");
    expect(reloaded?.detectedAlternatives).toEqual([
      { label: "A", content: "nova A" },
      { label: "C", content: "nova C" },
      { label: "D", content: "nova D" },
    ]);
    expect(imp.id).toBeTruthy();
  });

  it("enunciado vazio não persiste a alteração", async () => {
    const { row } = await seedExtracted("edit-vazio", false);
    await expect(
      updateExtractedQuestion(
        repo,
        { userId: adminId, role: "ADMIN" },
        row.id,
        { detectedNumber: 1, statement: "  ", alternatives: [{ label: "A", content: "a" }] },
      ),
    ).rejects.toMatchObject({ code: "EMPTY_STATEMENT" });
    const reloaded = await findExtractedById(row.id, db);
    expect(reloaded?.detectedStatement).toBe("Original?");
  });

  it("IGNORED não pode ser editada e revisado trava edição", async () => {
    const ignored = await seedExtracted("edit-ign", true);
    await expect(
      updateExtractedQuestion(
        repo,
        { userId: adminId, role: "ADMIN" },
        ignored.row.id,
        {
          detectedNumber: 1,
          statement: "tentativa",
          alternatives: [{ label: "A", content: "a" }],
        },
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_IGNORED" });

    const { imp, row } = await seedExtracted("edit-rev", false);
    await markImportReviewed(imp.id, db);
    await expect(
      updateExtractedQuestion(
        repo,
        { userId: adminId, role: "ADMIN" },
        row.id,
        {
          detectedNumber: 1,
          statement: "tarde demais",
          alternatives: [{ label: "A", content: "a" }],
        },
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_REVIEWED" });
  });
});
