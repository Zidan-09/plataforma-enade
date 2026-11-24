import "dotenv/config";
import { cleanDatabase } from "../helpers/clean-db";
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { requestPdfImport } from "@/modules/pdf-processing/application/use-cases/request-pdf-import";
import {
  readTempPdfBytes,
  runPdfExtraction,
} from "@/modules/pdf-processing/application/use-cases/run-pdf-extraction";
import { completePdfReview } from "@/modules/pdf-processing/application/use-cases/complete-pdf-review";
import {
  createPendingImport,
  findImportByHash,
  findImportById,
  markImportCompleted,
  markImportFailed,
  markImportProcessing,
  markImportReviewed,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import {
  listExtractedByImport,
  replaceExtractedQuestions,
} from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { extractPdfPages } from "@/modules/pdf-processing/infrastructure/pdf-text-extractor";
import {
  deleteTempPdf,
  saveTempPdf,
  tempPdfPath,
} from "@/modules/pdf-processing/infrastructure/temp-file-store";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";
import { makeTextPdf } from "../fixtures/pdf-fixtures";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

const r = {
  createPendingImport: (input: {
    originalFileName: string;
    contentHash: string;
    createdById: string;
  }) => createPendingImport(input, db),
  findImportByHash: (hash: string) => findImportByHash(hash, db),
  findImportById: (id: string) => findImportById(id, db),
  markProcessing: (id: string) => markImportProcessing(id, db),
  markCompleted: (id: string, n: number) => markImportCompleted(id, n, db),
  markFailed: (id: string, code: string, msg: string) =>
    markImportFailed(id, code, msg, db),
  replaceExtracted: (
    importId: string,
    rows: Parameters<typeof replaceExtractedQuestions>[1],
  ) => replaceExtractedQuestions(importId, rows, db),
  markReviewed: (id: string) => markImportReviewed(id, db),
};

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin Review",
      email: `review-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  adminId = admin.id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB04 review flow integration (RF04)", () => {
  it("ADMIN percorre upload → processar → visualizar → concluir", async () => {
    const bytes = await makeTextPdf([
      ["QUESTÃO 1", "Quanto é 2+2?", "A) 3", "B) 4"],
      ["QUESTÃO 2", "Cor do céu?", "A) Azul", "B) Verde"],
    ]);
    const tag = Date.now().toString(36);
    const uploaded = await requestPdfImport(
      { ...r, saveTempPdf },
      { userId: adminId, role: "ADMIN" },
      adminId,
      {
        fileName: `fluxo-${tag}.pdf`,
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      },
    );

    const extracted = await runPdfExtraction(
      { ...r, readTempPdf: readTempPdfBytes, extractPages: extractPdfPages },
      { userId: adminId, role: "ADMIN" },
      uploaded.importId,
    );
    expect(extracted.extracted).toBe(2);

    const imp = await findImportById(uploaded.importId, db);
    const rows = await listExtractedByImport(uploaded.importId, db);
    const vm = toReviewViewModel(imp!, rows);
    expect(vm.pending).toHaveLength(2);
    expect(vm.ignored).toHaveLength(0);
    expect(vm.pending[0].alternatives.map((a) => a.label)).toEqual(["A", "B"]);

    await completePdfReview(
      { findImportById: r.findImportById, markImportReviewed: r.markReviewed, deleteTempPdf },
      { userId: adminId, role: "ADMIN" },
      uploaded.importId,
    );
    const done = await findImportById(uploaded.importId, db);
    expect(done?.reviewedAt).not.toBeNull();
    expect(existsSync(tempPdfPath(uploaded.importId))).toBe(false);
  });

  it("STUDENT é bloqueado no processamento e na conclusão", async () => {
    await expect(
      runPdfExtraction(
        { ...r, readTempPdf: readTempPdfBytes, extractPages: extractPdfPages },
        { userId: "stu", role: "STUDENT" },
        "qualquer",
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      completePdfReview(
        { findImportById: r.findImportById, markImportReviewed: r.markReviewed, deleteTempPdf },
        { userId: "stu", role: "STUDENT" },
        "qualquer",
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
