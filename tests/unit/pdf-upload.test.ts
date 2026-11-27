import { describe, expect, it } from "vitest";
import { completePdfReview } from "@/modules/pdf-processing/application/use-cases/complete-pdf-review";
import { requestPdfImport } from "@/modules/pdf-processing/application/use-cases/request-pdf-import";
import { deletePdfImport } from "@/modules/pdf-processing/application/use-cases/delete-pdf-import";
import { sha256Hex } from "@/modules/pdf-processing/domain/content-hash";
import {
  PdfImportNotFoundError,
  PdfValidationError,
} from "@/modules/pdf-processing/domain/errors";
import {
  PDF_MAX_BYTES,
  validatePageCount,
  validatePdfUpload,
} from "@/modules/pdf-processing/domain/pdf-validation";

function pdfBytes(extra = ""): Uint8Array {
  return new Uint8Array(
    Buffer.from(`%PDF-1.7\n${extra}\n%%EOF`, "utf8"),
  );
}

const admin = { userId: "admin-1", role: "ADMIN" as const };
const student = { userId: "stu-1", role: "STUDENT" as const };

describe("pdf-validation (PB02)", () => {
  it("accepts a valid pdf", () => {
    const bytes = pdfBytes("1 0 obj");
    expect(() =>
      validatePdfUpload({
        fileName: "prova.pdf",
        mimeType: "application/pdf",
        sizeBytes: bytes.length,
        bytes,
      }),
    ).not.toThrow();
  });

  it("rejects wrong extension and mime", () => {
    const bytes = pdfBytes();
    expect(() =>
      validatePdfUpload({ fileName: "prova.txt", mimeType: "application/pdf", sizeBytes: bytes.length, bytes }),
    ).toThrow(expect.objectContaining({ code: "INVALID_TYPE" }));
    expect(() =>
      validatePdfUpload({ fileName: "prova.pdf", mimeType: "text/plain", sizeBytes: bytes.length, bytes }),
    ).toThrow(expect.objectContaining({ code: "INVALID_TYPE" }));
  });

  it("rejects empty and corrupted files", () => {
    expect(() =>
      validatePdfUpload({ fileName: "a.pdf", mimeType: "application/pdf", sizeBytes: 0, bytes: new Uint8Array() }),
    ).toThrow(expect.objectContaining({ code: "EMPTY" }));
    const fake = new Uint8Array(Buffer.from("MZ fake binary", "utf8"));
    expect(() =>
      validatePdfUpload({ fileName: "a.pdf", mimeType: "application/pdf", sizeBytes: fake.length, bytes: fake }),
    ).toThrow(PdfValidationError);
  });

  it("rejects oversized files", () => {
    const bytes = pdfBytes();
    expect(() =>
      validatePdfUpload({
        fileName: "a.pdf",
        mimeType: "application/pdf",
        sizeBytes: PDF_MAX_BYTES + 1,
        bytes,
      }),
    ).toThrow(expect.objectContaining({ code: "TOO_LARGE" }));
  });

  it("validates page count limits (20MB / 1000 páginas)", () => {
    expect(() => validatePageCount(0)).toThrow(PdfValidationError);
    expect(() => validatePageCount(1001)).toThrow(
      expect.objectContaining({ code: "TOO_MANY_PAGES" }),
    );
    expect(() => validatePageCount(50)).not.toThrow();
  });

  it("hashes content deterministically without storing bytes", () => {
    const bytes = pdfBytes("abc");
    expect(sha256Hex(bytes)).toBe(sha256Hex(pdfBytes("abc")));
    expect(sha256Hex(bytes)).toHaveLength(64);
  });
});

describe("request-pdf-import use-case (PB02)", () => {
  function deps() {
    const store = new Map<string, { id: string; status: "PENDING" }>();
    const saved: { importId: string; bytes: Uint8Array }[] = [];
    return {
      store,
      saved,
      createPendingImport: async (input: {
        originalFileName: string;
        contentHash: string;
        createdById: string;
      }) => {
        const id = `imp-${store.size + 1}`;
        store.set(input.contentHash, { id, status: "PENDING" });
        return { id };
      },
      findImportByHash: async (contentHash: string) =>
        store.get(contentHash) ?? null,
      saveTempPdf: async (importId: string, bytes: Uint8Array) => {
        saved.push({ importId, bytes });
        return `/tmp/${importId}.pdf`;
      },
    };
  }

  it("blocks STUDENT uploads", async () => {
    const d = deps();
    await expect(
      requestPdfImport(d, student, student.userId, {
        fileName: "a.pdf",
        mimeType: "application/pdf",
        sizeBytes: 10,
        bytes: pdfBytes(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("registers PENDING and saves temp bytes", async () => {
    const d = deps();
    const bytes = pdfBytes("conteudo");
    const result = await requestPdfImport(d, admin, admin.userId, {
      fileName: "prova.pdf",
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    });
    expect(result.status).toBe("PENDING");
    expect(result.duplicate).toBe(false);
    expect(d.store.size).toBe(1);
    expect(d.saved).toHaveLength(1);
    expect(d.saved[0].importId).toBe(result.importId);
  });

  it("returns existing record on duplicate content", async () => {
    const d = deps();
    const bytes = pdfBytes("mesmo");
    const first = await requestPdfImport(d, admin, admin.userId, {
      fileName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    });
    const second = await requestPdfImport(d, admin, admin.userId, {
      fileName: "copia.pdf",
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      bytes,
    });
    expect(second.duplicate).toBe(true);
    expect(second.importId).toBe(first.importId);
  });
});

describe("complete-pdf-review use-case (expurgo, ADR-007)", () => {
  it("blocks non-admin and unknown imports", async () => {
    const noAuth = {
      findImportById: async () => ({ id: "x", status: "COMPLETED" }),
      markImportReviewed: async () => {},
      deleteTempPdf: async () => {},
    };
    await expect(completePdfReview(noAuth, student, "x")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const missing = {
      findImportById: async () => null,
      markImportReviewed: async () => {},
      deleteTempPdf: async () => {},
    };
    await expect(completePdfReview(missing, admin, "x")).rejects.toBeInstanceOf(
      PdfImportNotFoundError,
    );
  });

  it("marks reviewed and purges temp bytes", async () => {
    const calls: string[] = [];
    let reviewed: string | null = null;
    await completePdfReview(
      {
        findImportById: async (id: string) => ({ id, status: "COMPLETED" }),
        markImportReviewed: async (id: string) => {
          reviewed = id;
        },
        deleteTempPdf: async (importId: string) => {
          calls.push(importId);
        },
      },
      admin,
      "imp-9",
    );
    expect(reviewed).toBe("imp-9");
    expect(calls).toEqual(["imp-9"]);
  });
});

describe("deletePdfImport use-case", () => {
  function deps(overrides: object = {}) {
    return {
      findImportById: async () => ({ id: "imp-1", status: "COMPLETED" as const }),
      deleteTempFile: async (_id: string) => {
        void _id;
      },
      deleteImport: async (_id: string) => {
        void _id;
      },
      ...overrides,
    };
  }

  it("blocks STUDENT", async () => {
    await expect(deletePdfImport(deps(), student, "imp-1")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects unknown import", async () => {
    await expect(
      deletePdfImport(deps({ findImportById: async () => null }), admin, "missing"),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("blocks while PROCESSING", async () => {
    await expect(
      deletePdfImport(
        deps({ findImportById: async () => ({ id: "imp-1", status: "PROCESSING" as const }) }),
        admin,
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_PROCESSING" });
  });

  it("deletes temp file and row", async () => {
    const calls: string[] = [];
    await deletePdfImport(
      deps({
        deleteTempFile: async (id: string) => {
          calls.push(`tmp:${id}`);
        },
        deleteImport: async (id: string) => {
          calls.push(`row:${id}`);
        },
      }),
      admin,
      "imp-1",
    );
    expect(calls).toEqual(["tmp:imp-1", "row:imp-1"]);
  });
});
