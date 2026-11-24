import { describe, expect, it } from "vitest";
import {
  canApproveExtractedQuestion,
  QuestionValidationError,
  validateExactlyOneCorrect,
} from "@/modules/questions/domain/question-rules";

describe("question-rules (PB12 persistência / RN01)", () => {
  it("accepts exactly one correct alternative", () => {
    expect(() =>
      validateExactlyOneCorrect([
        { label: "A", content: "resp A", isCorrect: false },
        { label: "B", content: "resp B", isCorrect: true },
      ]),
    ).not.toThrow();
  });

  it("rejects zero correct alternatives", () => {
    expect(() =>
      validateExactlyOneCorrect([
        { label: "A", content: "resp A", isCorrect: false },
      ]),
    ).toThrow(QuestionValidationError);
  });

  it("rejects two correct alternatives", () => {
    expect(() =>
      validateExactlyOneCorrect([
        { label: "A", content: "resp A", isCorrect: true },
        { label: "B", content: "resp B", isCorrect: true },
      ]),
    ).toThrow(/exactly one correct/);
  });

  it("rejects duplicated labels", () => {
    expect(() =>
      validateExactlyOneCorrect([
        { label: "A", content: "x", isCorrect: true },
        { label: "A", content: "y", isCorrect: false },
      ]),
    ).toThrow(/unique/);
  });

  it("never approves ignored (non-textual) extraction", () => {
    expect(
      canApproveExtractedQuestion({ ignoredReason: "NON_TEXTUAL_CONTENT" }),
    ).toBe(false);
    expect(canApproveExtractedQuestion({ ignoredReason: null })).toBe(true);
  });
});
