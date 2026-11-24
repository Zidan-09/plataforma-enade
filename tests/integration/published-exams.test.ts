import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { cleanDatabase } from "../helpers/clean-db";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { listPublishedExams } from "@/modules/exams/application/queries/list-published-exams";
import { listPublishedExams as repoList } from "@/modules/exams/infrastructure/exam-repository";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;

const deps = {
  listPublished: () => repoList(db),
};

async function makeExam(
  adminId: string,
  status: "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE",
  title: string,
  publishedAt: Date | null,
) {
  return db.exam.create({
    data: {
      title,
      year: 2023,
      course: "Sistemas",
      status,
      publishedAt,
      createdById: adminId,
      questions: {
        create: [{ questionId: (await db.question.create({ data: { statement: "Q?" } })).id, position: 1 }],
      },
    },
  });
}

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin",
      email: `pub-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  await makeExam(admin.id, "DRAFT", "Rascunho", null);
  await makeExam(admin.id, "REVIEW", "Em revisão", null);
  await makeExam(
    admin.id,
    "PUBLISHED",
    "Publicada antiga",
    new Date(Date.now() - 86400000),
  );
  await makeExam(admin.id, "PUBLISHED", "Publicada nova", new Date());
  await makeExam(admin.id, "UNAVAILABLE", "Retirada", new Date(Date.now() - 3600000));
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB08 published list integration (PostgreSQL real)", () => {
  it("lista só PUBLISHED, recentes primeiro, com contagem", async () => {
    const result = await listPublishedExams(deps, { userId: "stu", role: "STUDENT" });
    expect(result.map((e) => e.title)).toEqual(["Publicada nova", "Publicada antiga"]);
    expect(result[0].questionCount).toBe(1);
    for (const item of result) {
      expect(item).not.toHaveProperty("alternatives");
    }
  });
});
