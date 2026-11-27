import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/shared/infrastructure/db";

export type PdfImportStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export type PdfImportRecord = {
  id: string;
  originalFileName: string;
  contentHash: string | null;
  status: PdfImportStatus;
  errorCode: string | null;
  errorMessage: string | null;
  pageCount: number | null;
  reviewedAt: Date | null;
  createdAt: Date;
};

/**
 * Persistência de importações. Nunca expõe bytes; só metadados.
 */
export async function createPendingImport(
  input: {
    originalFileName: string;
    contentHash: string;
    createdById: string;
  },
  client: PrismaClient = prisma,
): Promise<PdfImportRecord> {
  const row = await client.pdfImport.create({
    data: {
      originalFileName: input.originalFileName.slice(0, 255),
      contentHash: input.contentHash,
      status: "PENDING",
      createdById: input.createdById,
    },
  });
  return toRecord(row);
}

export async function findImportById(
  id: string,
  client: PrismaClient = prisma,
): Promise<PdfImportRecord | null> {
  const row = await client.pdfImport.findUnique({ where: { id } });
  return row ? toRecord(row) : null;
}

export async function findImportByHash(
  contentHash: string,
  client: PrismaClient = prisma,
): Promise<PdfImportRecord | null> {
  const row = await client.pdfImport.findUnique({ where: { contentHash } });
  return row ? toRecord(row) : null;
}

export async function listRecentImports(
  limit = 20,
  client: PrismaClient = prisma,
): Promise<PdfImportRecord[]> {
  const rows = await client.pdfImport.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
  return rows.map(toRecord);
}

export async function markImportProcessing(
  id: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.pdfImport.update({
    where: { id },
    data: { status: "PROCESSING", startedAt: new Date(), errorCode: null, errorMessage: null },
  });
}

export async function markImportCompleted(
  id: string,
  pageCount: number,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.pdfImport.update({
    where: { id },
    data: { status: "COMPLETED", pageCount, completedAt: new Date() },
  });
}

export async function markImportFailed(
  id: string,
  errorCode: string,
  errorMessage: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.pdfImport.update({
    where: { id },
    data: {
      status: "FAILED",
      errorCode: errorCode.slice(0, 64),
      errorMessage: errorMessage.slice(0, 500),
      completedAt: new Date(),
    },
  });
}

/**
 * Exclui a importação; questões extraídas caem por cascade no banco.
 * Provas oficiais são cópias independentes e sobrevivem.
 */
export async function deleteImportById(
  id: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.pdfImport.delete({ where: { id } });
}

/** Revisão concluída (PB04/05): registra e libera o expurgo do binário. */
export async function markImportReviewed(
  id: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.pdfImport.update({
    where: { id },
    data: { reviewedAt: new Date() },
  });
}

function toRecord(row: {
  id: string;
  originalFileName: string;
  contentHash: string | null;
  status: string;
  errorCode: string | null;
  errorMessage: string | null;
  pageCount: number | null;
  reviewedAt: Date | null;
  createdAt: Date;
}): PdfImportRecord {
  return {
    id: row.id,
    originalFileName: row.originalFileName,
    contentHash: row.contentHash,
    status: row.status as PdfImportStatus,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    pageCount: row.pageCount,
    reviewedAt: row.reviewedAt,
    createdAt: row.createdAt,
  };
}
