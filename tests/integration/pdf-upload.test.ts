import "dotenv/config";
import { cleanDatabase } from "../helpers/clean-db";
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { requestPdfImport } from "@/modules/pdf-processing/application/use-cases/request-pdf-import";
import { completePdfReview } from "@/modules/pdf-processing/application/use-cases/complete-pdf-review";
import {
  createPendingImport,
  findImportByHash,
  findImportById,
  markImportReviewed,
} from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import {
  deleteTempPdf,
  saveTempPdf,
  tempPdfPath,
} from "@/modules/pdf-processing/infrastructure/temp-file-store";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;
let adminId: string;

function pdfBytes(marker: string): Uint8Array {
  return new Uint8Array(Buffer.from(`%PDF-1.7\n${marker}\n%%EOF`, "utf8"));
}

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
  await cleanDatabase(db);
  const admin = await db.user.create({
    data: {
      name: "Admin Upload",
      email: `upload-admin-${Date.now().toString(36)}@example.com`,
      passwordHash: await hashPassword("segredo123"),
      role: "ADMIN",
    },
  });
  adminId = admin.id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("PB02 upload integration (PostgreSQL real + temp)", () => {
  it("ADMIN registra PENDING e o binário fica só no temporário", async () => {
    const bytes = pdfBytes(`prova-${Date.now().toString(36)}`);
    const result = await requestPdfImport(
      {
        createPendingImport: (input) => createPendingImport(input, db),
        findImportByHash: (hash) => findImportByHash(hash, db),
        saveTempPdf,
      },
      { userId: adminId, role: "ADMIN" },
      adminId,
      {
        fileName: "enade-2023.pdf",
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      },
    );
    expect(result.status).toBe("PENDING");
    expect(existsSync(tempPdfPath(result.importId))).toBe(true);

    const row = await findImportById(result.importId, db);
    expect(row?.originalFileName).toBe("enade-2023.pdf");
    expect(row?.contentHash).toHaveLength(64);
    expect(row?.reviewedAt).toBeNull();
  });

  it("conteúdo duplicado retorna o registro existente", async () => {
    const bytes = pdfBytes(`dup-${Date.now().toString(36)}`);
    const input = {
      fileName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    };
    const first = await requestPdfImport(
      {
        createPendingImport: (input) => createPendingImport(input, db),
        findImportByHash: (hash) => findImportByHash(hash, db),
        saveTempPdf,
      },
      { userId: adminId, role: "ADMIN" },
      adminId,
      input,
    );
    const second = await requestPdfImport(
      {
        createPendingImport: (input) => createPendingImport(input, db),
        findImportByHash: (hash) => findImportByHash(hash, db),
        saveTempPdf,
      },
      { userId: adminId, role: "ADMIN" },
      adminId,
      { ...input, fileName: "copia.pdf" },
    );
    expect(second.duplicate).toBe(true);
    expect(second.importId).toBe(first.importId);
  });

  it("STUDENT é bloqueado e nada é persistido", async () => {
    const bytes = pdfBytes("negado");
    await expect(
      requestPdfImport(
        {
          createPendingImport: (input) => createPendingImport(input, db),
          findImportByHash: (hash) => findImportByHash(hash, db),
          saveTempPdf,
        },
        { userId: "stu-x", role: "STUDENT" },
        "stu-x",
        {
          fileName: "a.pdf",
          mimeType: "application/pdf",
          sizeBytes: bytes.length,
          bytes,
        },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("conclusão da revisão marca reviewedAt e expurga o temporário", async () => {
    const bytes = pdfBytes(`revisao-${Date.now().toString(36)}`);
    const created = await requestPdfImport(
      {
        createPendingImport: (input) => createPendingImport(input, db),
        findImportByHash: (hash) => findImportByHash(hash, db),
        saveTempPdf,
      },
      { userId: adminId, role: "ADMIN" },
      adminId,
      {
        fileName: "revisar.pdf",
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      },
    );
    expect(existsSync(tempPdfPath(created.importId))).toBe(true);

    await completePdfReview(
      {
        findImportById: (id) => findImportById(id, db),
        markImportReviewed: (id) => markImportReviewed(id, db),
        deleteTempPdf,
      },
      { userId: adminId, role: "ADMIN" },
      created.importId,
    );

    const row = await findImportById(created.importId, db);
    expect(row?.reviewedAt).not.toBeNull();
    expect(existsSync(tempPdfPath(created.importId))).toBe(false);
  });
});
