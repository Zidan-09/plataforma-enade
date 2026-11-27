import { describe, expect, it } from "vitest";
import {
  EXTRACTED_EDIT_ERROR_CODES,
  ExtractedEditError,
  validateExtractedEdit,
} from "@/modules/pdf-processing/domain/extracted-editing";
import { updateExtractedQuestion } from "@/modules/pdf-processing/application/use-cases/update-extracted-question";
import { deleteExtractedQuestion } from "@/modules/pdf-processing/application/use-cases/delete-extracted-question";
import { EXTRACTED_DELETION_ERROR_CODES } from "@/modules/pdf-processing/domain/extracted-deletion";

const admin = { userId: "admin-1", role: "ADMIN" as const };
const student = { userId: "stu-1", role: "STUDENT" as const };

const valid = {
  detectedNumber: 3,
  statement: "Enunciado corrigido?",
  alternatives: [
    { label: "A", content: "primeira" },
    { label: "B", content: "segunda" },
  ],
};

describe("validateExtractedEdit (PB05 / RF05)", () => {
  it("accepts a valid correction", () => {
    expect(() => validateExtractedEdit(valid)).not.toThrow();
  });

  it("rejects each invalid field with its own code", () => {
    const cases: [string, object][] = [
      ["BAD_NUMBER", { ...valid, detectedNumber: 0 }],
      ["EMPTY_STATEMENT", { ...valid, statement: "   " }],
      ["STATEMENT_TOO_LONG", { ...valid, statement: "x".repeat(5001) }],
      ["NO_ALTERNATIVES", { ...valid, alternatives: [] }],
      [
        "TOO_MANY_ALTERNATIVES",
        {
          ...valid,
          alternatives: Array.from({ length: 11 }, (_, i) => ({
            label: "A",
            content: `alt ${i}`,
          })),
        },
      ],
      ["BAD_LABEL", { ...valid, alternatives: [{ label: "F", content: "x" }] }],
      [
        "DUP_LABEL",
        {
          ...valid,
          alternatives: [
            { label: "A", content: "x" },
            { label: "a", content: "y" },
          ],
        },
      ],
      ["EMPTY_CONTENT", { ...valid, alternatives: [{ label: "A", content: "  " }] }],
    ];
    for (const [code, input] of cases) {
      try {
        validateExtractedEdit(input as typeof valid);
        expect.unreachable(`should throw ${code}`);
      } catch (err) {
        expect(err).toBeInstanceOf(ExtractedEditError);
        expect((err as ExtractedEditError).code).toBe(
          EXTRACTED_EDIT_ERROR_CODES[code as keyof typeof EXTRACTED_EDIT_ERROR_CODES],
        );
      }
    }
  });
});

describe("updateExtractedQuestion use-case (PB05)", () => {
  function deps(overrides: object = {}) {
    return {
      findExtractedById: async () => ({
        id: "ex-1",
        importId: "imp-1",
        ignoredReason: null as string | null,
      }),
      findImportById: async () => ({ id: "imp-1", reviewedAt: null as Date | null }),
      updateExtracted: async () => {},
      ...overrides,
    };
  }

  it("blocks STUDENT", async () => {
    await expect(
      updateExtractedQuestion(deps(), student, "ex-1", valid),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks IGNORED questions (ADR-006)", async () => {
    await expect(
      updateExtractedQuestion(
        deps({
          findExtractedById: async () => ({
            id: "ex-1",
            importId: "imp-1",
            ignoredReason: "NON_TEXTUAL_CONTENT",
          }),
        }),
        admin,
        "ex-1",
        valid,
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_IGNORED" });
  });

  it("blocks already reviewed imports", async () => {
    await expect(
      updateExtractedQuestion(
        deps({
          findImportById: async () => ({ id: "imp-1", reviewedAt: new Date() }),
        }),
        admin,
        "ex-1",
        valid,
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_REVIEWED" });
  });

  it("normalizes labels and trims content on save", async () => {
    let saved: { label: string; content: string }[] = [];
    await updateExtractedQuestion(
      deps({
        updateExtracted: async (
          _id: string,
          input: { alternatives: { label: string; content: string }[] },
        ) => {
          saved = input.alternatives;
        },
      }),
      admin,
      "ex-1",
      {
        ...valid,
        alternatives: [{ label: " b ", content: "  texto  " }],
      },
    );
    expect(saved).toEqual([{ label: "B", content: "texto" }]);
  });
});

describe("deleteExtractedQuestion use-case (RF05b)", () => {
  function deps(overrides: object = {}) {
    return {
      findExtractedById: async () => ({
        id: "ex-1",
        importId: "imp-1",
        ignoredReason: null as string | null,
      }),
      findImportById: async () => ({ id: "imp-1", reviewedAt: null as Date | null }),
      deleteExtracted: async (_id: string) => {
        void _id;
      },
      ...overrides,
    };
  }

  it("blocks STUDENT", async () => {
    await expect(deleteExtractedQuestion(deps(), student, "ex-1", "imp-1")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects unknown question", async () => {
    await expect(
      deleteExtractedQuestion(
        deps({ findExtractedById: async () => null }),
        admin,
        "missing",
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects question from another import", async () => {
    await expect(
      deleteExtractedQuestion(deps(), admin, "ex-1", "imp-2"),
    ).rejects.toMatchObject({ code: EXTRACTED_DELETION_ERROR_CODES.IMPORT_MISMATCH });
  });

  it("blocks IGNORED questions", async () => {
    await expect(
      deleteExtractedQuestion(
        deps({
          findExtractedById: async () => ({
            id: "ex-1",
            importId: "imp-1",
            ignoredReason: "NON_TEXTUAL_CONTENT",
          }),
        }),
        admin,
        "ex-1",
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_IGNORED" });
  });

  it("blocks already reviewed imports", async () => {
    await expect(
      deleteExtractedQuestion(
        deps({ findImportById: async () => ({ id: "imp-1", reviewedAt: new Date() }) }),
        admin,
        "ex-1",
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_REVIEWED" });
  });

  it("deletes the requested row", async () => {
    let deleted: string | null = null;
    await deleteExtractedQuestion(
      deps({ deleteExtracted: async (id: string) => { deleted = id; } }),
      admin,
      "ex-1",
      "imp-1",
    );
    expect(deleted).toBe("ex-1");
  });
});
