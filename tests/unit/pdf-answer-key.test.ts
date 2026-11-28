import { describe, expect, it } from "vitest";
import {
  AnswerKeyError,
  toLabelList,
  validateAnswerKeyMark,
} from "@/modules/pdf-processing/domain/extracted-answer-key";
import {
  setExtractedAnswerKey,
  summarizeCompleteness,
} from "@/modules/pdf-processing/application/use-cases/set-extracted-answer-key";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";

const admin = { userId: "admin-1", role: "ADMIN" as const };
const student = { userId: "stu-1", role: "STUDENT" as const };
const alternatives = [{ label: "A" }, { label: "B" }, { label: "C" }];

describe("validateAnswerKeyMark (PB06 / RF06)", () => {
  it("accepts an existing label case-insensitively", () => {
    expect(validateAnswerKeyMark(alternatives, "b")).toBe("B");
  });

  it("rejects unknown labels and empty lists", () => {
    expect(() => validateAnswerKeyMark(alternatives, "F")).toThrow(AnswerKeyError);
    expect(() => validateAnswerKeyMark([], "A")).toThrow(
      expect.objectContaining({ code: "NO_ALTERNATIVES" }),
    );
  });

  it("normalizes persisted JSON to labels", () => {
    expect(
      toLabelList([{ label: "A" }, { label: 1 }, "x", null]),
    ).toEqual([{ label: "A" }]);
    expect(toLabelList(null)).toEqual([]);
  });
});

describe("setExtractedAnswerKey use-case (PB06)", () => {
  function deps(overrides: object = {}) {
    return {
      findExtractedById: async () => ({
        id: "ex-1",
        importId: "imp-1",
        ignoredReason: null as string | null,
        detectedAlternatives: [{ label: "A" }, { label: "B" }],
      }),
      findImportById: async () => ({ id: "imp-1", reviewedAt: null as Date | null }),
      setAnswerKey: async () => {},
      ...overrides,
    };
  }

  it("blocks STUDENT, IGNORED and reviewed imports", async () => {
    await expect(
      setExtractedAnswerKey(deps(), student, "ex-1", "A"),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      setExtractedAnswerKey(
        deps({
          findExtractedById: async () => ({
            id: "ex-1",
            importId: "imp-1",
            ignoredReason: "NON_TEXTUAL_CONTENT",
            detectedAlternatives: [{ label: "A" }],
          }),
        }),
        admin,
        "ex-1",
        "A",
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_IGNORED" });
    await expect(
      setExtractedAnswerKey(
        deps({
          findImportById: async () => ({ id: "imp-1", reviewedAt: new Date() }),
        }),
        admin,
        "ex-1",
        "A",
      ),
    ).rejects.toMatchObject({ code: "BLOCKED_REVIEWED" });
  });

  it("persists the normalized label (set replaces)", async () => {
    let saved: string | null = null;
    await setExtractedAnswerKey(
      deps({
        setAnswerKey: async (_id: string, label: string) => {
          saved = label;
        },
      }),
      admin,
      "ex-1",
      " b ",
    );
    expect(saved).toBe("B");
  });
});

describe("summarizeCompleteness + view model (PB06)", () => {
  it("counts only PENDING and detects full key", () => {
    expect(
      summarizeCompleteness([
        { ignoredReason: null, correctLabel: "A" },
        { ignoredReason: null, correctLabel: null },
        { ignoredReason: "NON_TEXTUAL_CONTENT", correctLabel: null },
      ]),
    ).toEqual({ total: 2, marked: 1, missing: 1, complete: false });
    expect(
      summarizeCompleteness([{ ignoredReason: null, correctLabel: "B" }]).complete,
    ).toBe(true);
    expect(summarizeCompleteness([]).complete).toBe(false);
  });

  it("view model exposes key state per question and header", () => {
    const vm = toReviewViewModel(
      {
        id: "imp-1",
        originalFileName: "a.pdf",
        status: "COMPLETED",
        pageCount: 1,
        errorMessage: null,
        reviewedAt: null,
      },
      [
        {
          id: "q1",
          detectedNumber: 1,
          detectedStatement: "Uma?",
          detectedAlternatives: [{ label: "A", content: "a" }],
          page: 1,
          method: "TEXT",
          ignoredReason: null,
          alerts: [],
          correctLabel: "A",
        },
        {
          id: "q2",
          detectedNumber: 2,
          detectedStatement: "Duas?",
          detectedAlternatives: [{ label: "A", content: "a" }],
          page: 1,
          method: "TEXT",
          ignoredReason: null,
          alerts: [],
          correctLabel: null,
        },
      ],
    );
    expect(vm.answerKey).toEqual({
      total: 2,
      marked: 1,
      missing: 1,
      complete: false,
      missingRequired: 1,
    });
    expect(vm.pending[0].correctLabel).toBe("A");
    expect(vm.pending[1].correctLabel).toBeNull();
  });
});
