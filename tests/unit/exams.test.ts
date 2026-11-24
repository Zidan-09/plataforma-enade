import { describe, expect, it } from "vitest";
import {
  assertMutable,
  assertTransition,
  validatePublishable,
  EXAM_ERROR_CODES,
  ExamError,
} from "@/modules/exams/domain/exam";
import { publishExam } from "@/modules/exams/application/use-cases/exam-lifecycle";

const admin = { userId: "admin-1", role: "ADMIN" as const };

function publishable(overrides: object = {}) {
  return {
    title: "ENADE 2023",
    year: 2023,
    course: "Sistemas",
    questions: [
      {
        position: 1,
        statement: "Quanto é 1+1?",
        alternatives: [
          { label: "A", content: "1", isCorrect: false },
          { label: "B", content: "2", isCorrect: true },
        ],
      },
    ],
    ...overrides,
  };
}

describe("exam transitions (PB07)", () => {
  it("allows DRAFT→REVIEW→PUBLISHED and PUBLISHED→UNAVAILABLE", () => {
    expect(() => assertTransition("DRAFT", "REVIEW")).not.toThrow();
    expect(() => assertTransition("REVIEW", "PUBLISHED")).not.toThrow();
    expect(() => assertTransition("REVIEW", "DRAFT")).not.toThrow();
    expect(() => assertTransition("PUBLISHED", "UNAVAILABLE")).not.toThrow();
  });

  it("rejects publish from DRAFT and any edit path from PUBLISHED", () => {
    expect(() => assertTransition("DRAFT", "PUBLISHED")).toThrow(
      expect.objectContaining({ code: "INVALID_TRANSITION" }),
    );
    expect(() => assertMutable("PUBLISHED")).toThrow(
      expect.objectContaining({ code: "IMMUTABLE_PUBLISHED" }),
    );
    expect(() => assertMutable("REVIEW")).not.toThrow();
  });
});

describe("validatePublishable (RN01)", () => {
  it("accepts a complete valid exam", () => {
    expect(() => validatePublishable(publishable())).not.toThrow();
  });

  it("rejects each RN01 violation with its code", () => {
    const cases: [string, object][] = [
      ["INVALID_METADATA", publishable({ title: "  " })],
      ["NO_QUESTIONS", publishable({ questions: [] })],
      [
        "INVALID_ORDER",
        publishable({
          questions: [
            { position: 1, statement: "a", alternatives: [{ label: "A", content: "a", isCorrect: true }, { label: "B", content: "b", isCorrect: false }] },
            { position: 1, statement: "b", alternatives: [{ label: "A", content: "a", isCorrect: true }, { label: "B", content: "b", isCorrect: false }] },
          ],
        }),
      ],
      [
        "EMPTY_STATEMENT",
        publishable({
          questions: [{ position: 1, statement: "  ", alternatives: [{ label: "A", content: "a", isCorrect: true }, { label: "B", content: "b", isCorrect: false }] }],
        }),
      ],
      [
        "INVALID_ALTERNATIVES",
        publishable({
          questions: [
            {
              position: 1,
              statement: "q?",
              alternatives: [
                { label: "A", content: "a", isCorrect: true },
                { label: "B", content: "b", isCorrect: true },
              ],
            },
          ],
        }),
      ],
    ];
    for (const [code, input] of cases) {
      try {
        validatePublishable(input as ReturnType<typeof publishable>);
        expect.unreachable(`should throw ${code}`);
      } catch (err) {
        expect(err).toBeInstanceOf(ExamError);
        expect((err as ExamError).code).toBe(
          EXAM_ERROR_CODES[code as keyof typeof EXAM_ERROR_CODES],
        );
      }
    }
  });
});

describe("publishExam concurrency guard (PB07)", () => {
  it("surfaces PUBLISH_CONFLICT when status changed underneath", async () => {
    await expect(
      publishExam(
        {
          findExamById: async () => ({ id: "e1", status: "REVIEW" }),
          loadExamForPublish: async () => ({
            id: "e1",
            title: "T",
            year: 2023,
            course: "C",
            status: "REVIEW",
            questions: [
              {
                position: 1,
                snapshot: {
                  statement: "q?",
                  alternatives: [
                    { label: "A", content: "a", isCorrect: false },
                    { label: "B", content: "b", isCorrect: true },
                  ],
                },
              },
            ],
          }),
          transitionStatus: async () => false,
          updateMetadata: async () => {},
        },
        admin,
        "e1",
      ),
    ).rejects.toMatchObject({ code: "PUBLISH_CONFLICT" });
  });
});
