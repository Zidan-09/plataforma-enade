import "dotenv/config";
import { cleanDatabase } from "../helpers/clean-db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { requestPdfImport } from "@/modules/pdf-processing/application/use-cases/request-pdf-import";
import { runPdfExtraction } from "@/modules/pdf-processing/application/use-cases/run-pdf-extraction";
import {
  createPendingImport,
  findImportByHash,
  findImportById,
  markImportCompleted,
  markImportFailed,
  markImportProcessing,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import {
  listExtractedByImport,
  replaceExtractedQuestions,
} from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { extractPdfPages } from "@/modules/pdf-processing/infrastructure/pdf-text-extractor";
import { saveTempPdf } from "@/modules/pdf-processing/infrastructure/temp-file-store";
import { readTempPdfBytes } from "@/modules/pdf-processing/application/use-cases/run-pdf-extraction";
import { makeImageOnlyPdf, makeTextPdf } from "../fixtures/pdf-fixtures";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

const repo = {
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
  readTempPdf: readTempPdfBytes,
};

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin Extracao",
      email: `extracao-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  adminId = admin.id;
});

afterAll(async () => {
  await db.$disconnect();
});

async function uploadMarker(marker: string): Promise<string> {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText(`conteudo-${marker}-${Date.now().toString(36)}`, {
    x: 50,
    y: 750,
    font,
    size: 12,
  });
  const bytes = new Uint8Array(await doc.save());
  const result = await requestPdfImport(
    { ...repo, saveTempPdf },
    { userId: adminId, role: "ADMIN" },
    adminId,
    {
      fileName: `${marker}.pdf`,
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    },
  );
  return result.importId;
}

describe("PB03 extraction integration (pdfjs + Postgres reais)", () => {
  it("extrai 2 questões textuais fim a fim (upload → COMPLETED)", async () => {
    const bytes = await makeTextPdf([
      ["QUESTÃO 1", "Quanto é 1+1?", "A) 1", "B) 2", "C) 3"],
      ["QUESTÃO 2", "Capital do Piauí?", "A) Teresina", "B) Palmas"],
    ]);
    const uploaded = await requestPdfImport(
      { ...repo, saveTempPdf },
      { userId: adminId, role: "ADMIN" },
      adminId,
      {
        fileName: `duas-${Date.now().toString(36)}.pdf`,
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      },
    );

    const result = await runPdfExtraction(
      { ...repo, readTempPdf: readTempPdfBytes, extractPages: extractPdfPages },
      { userId: adminId, role: "ADMIN" },
      uploaded.importId,
    );

    expect(result.pageCount).toBe(2);
    expect(result.extracted).toBe(2);
    const rows = await listExtractedByImport(uploaded.importId, db);
    expect(rows).toHaveLength(2);
    expect(rows[0].method).toBe("TEXT");
    expect(rows[0].reviewStatus).toBe("PENDING");
    expect(
      (rows[0].detectedAlternatives as { label: string }[]).map((a) => a.label),
    ).toEqual(["A", "B", "C"]);
    const done = await findImportById(uploaded.importId, db);
    expect(done?.status).toBe("COMPLETED");
    expect(done?.pageCount).toBe(2);
  });

  it("PDF digitalizado sem OCR falha com OCR_REQUIRED (sem incompletude silenciosa)", async () => {
    const bytes = await makeImageOnlyPdf();
    const uploaded = await requestPdfImport(
      { ...repo, saveTempPdf },
      { userId: adminId, role: "ADMIN" },
      adminId,
      {
        fileName: `scan-${Date.now().toString(36)}.pdf`,
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      },
    );

    await expect(
      runPdfExtraction(
        { ...repo, readTempPdf: readTempPdfBytes, extractPages: extractPdfPages },
        { userId: adminId, role: "ADMIN" },
        uploaded.importId,
      ),
    ).rejects.toMatchObject({ code: "OCR_REQUIRED" });

    const failed = await findImportById(uploaded.importId, db);
    expect(failed?.status).toBe("FAILED");
    expect(failed?.errorCode).toBe("OCR_REQUIRED");
  });

  it("usa o repositório real via uploadMarker (smoke do fluxo)", async () => {
    const importId = await uploadMarker("smoke");
    const row = await findImportById(importId, db);
    expect(row?.status).toBe("PENDING");
  });
});
