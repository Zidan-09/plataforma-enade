import { describe, expect, it } from "vitest";
import { listPublishedExams } from "@/modules/exams/application/queries/list-published-exams";

const student = { userId: "stu-1", role: "STUDENT" as const };
const admin = { userId: "adm-1", role: "ADMIN" as const };

describe("listPublishedExams query (PB08 / RF08)", () => {
  it("rejects unauthenticated callers", async () => {
    await expect(listPublishedExams({ listPublished: async () => [] }, null)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("serves STUDENT and ADMIN alike", async () => {
    const deps = {
      listPublished: async () => [
        {
          id: "e1",
          title: "T",
          year: 2023,
          course: "C",
          area: null,
          publishedAt: new Date(),
          questionCount: 2,
        },
      ],
    };
    for (const session of [student, admin]) {
      const result = await listPublishedExams(deps, session);
      expect(result).toHaveLength(1);
      expect(result[0].questionCount).toBe(2);
    }
  });

  it("never leaks alternatives, key or flags even from poisoned rows", async () => {
    const poisoned = {
      id: "e1",
      title: "T",
      year: 2023,
      course: "C",
      area: null,
      publishedAt: new Date(),
      questionCount: 1,
      alternatives: [{ label: "A", isCorrect: true }],
      showAnswerKeyAfterSubmission: true,
    };
    const [dto] = await listPublishedExams(
      { listPublished: async () => [poisoned] },
      student,
    );
    expect(dto).toEqual({
      id: "e1",
      title: "T",
      year: 2023,
      course: "C",
      area: null,
      questionCount: 1,
      publishedAt: poisoned.publishedAt,
    });
    expect("alternatives" in dto).toBe(false);
    expect(JSON.stringify(dto)).not.toContain("isCorrect");
  });
});
