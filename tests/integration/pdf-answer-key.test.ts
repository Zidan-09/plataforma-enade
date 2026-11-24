import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import {
  setExtractedAnswerKey,
  summarizeCompleteness,
} from "@/modules/pdf-processing/application/use-cases/set-extracted-answer-key";
import {
  countMissingAnswerKey,
  findExtractedById,
  setExtractedAnswerKey as persistKey,
} from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

const repo = {
  findExtractedById: (id: string) => findExtractedById(id, db),
  findImportById: (id: string) => findImportById(id, db),
  setAnswerKey: (id: string, label: string) => persistKey(id, label, db),
};

async function seedImport(tag: string, questions: number) {
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `key-${tag}-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  if (!adminId) adminId = admin.id;
  const imp = await db.pdfImport.create({
    data: {
      originalFileName: `${tag}.pdf`,
      contentHash: `key-${tag}-${Date.now().toString(36)}`,
      status: "COMPLETED",
      createdById: admin.id,
    },
  });
  const rows = [];
  for (let i = 1; i <= questions; i++) {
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
          page: 1,
          method: "TEXT",
          alerts: [],
        },
      }),
    );
  }
  return { imp, rows };
}

beforeAll(() => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB06 answer key integration (PostgreSQL real)", () => {
  it("marca, relê e troca a correta (sempre no máximo uma)", async () => {
    const { rows } = await seedImport("troca", 1);
    const id = rows[0].id;

    expect((await findExtractedById(id, db))?.correctLabel).toBeNull();

    await setExtractedAnswerKey(
      repo,
      { userId: adminId, role: "ADMIN" },
      id,
      "A",
    );
    expect((await findExtractedById(id, db))?.correctLabel).toBe("A");

    await setExtractedAnswerKey(
      repo,
      { userId: adminId, role: "ADMIN" },
      id,
      "B",
    );
    expect((await findExtractedById(id, db))?.correctLabel).toBe("B");
  });

  it("rótulo inexistente e STUDENT não alteram nada", async () => {
    const { rows } = await seedImport("negados", 1);
    const id = rows[0].id;

    await expect(
      setExtractedAnswerKey(repo, { userId: adminId, role: "ADMIN" }, id, "Z"),
    ).rejects.toMatchObject({ code: "UNKNOWN_LABEL" });
    await expect(
      setExtractedAnswerKey(repo, { userId: "stu", role: "STUDENT" }, id, "A"),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await findExtractedById(id, db))?.correctLabel).toBeNull();
  });

  it("completude em 1 query: 100% só com todas marcadas", async () => {
    const { imp, rows } = await seedImport("completo", 2);
    expect(await countMissingAnswerKey(imp.id, db)).toBe(2);

    await setExtractedAnswerKey(repo, { userId: adminId, role: "ADMIN" }, rows[0].id, "A");
    expect(await countMissingAnswerKey(imp.id, db)).toBe(1);

    await setExtractedAnswerKey(repo, { userId: adminId, role: "ADMIN" }, rows[1].id, "B");
    expect(await countMissingAnswerKey(imp.id, db)).toBe(0);

    const all = await db.extractedQuestion.findMany({ where: { importId: imp.id } });
    expect(summarizeCompleteness(all).complete).toBe(true);
  });
});
