import { describe, expect, it } from "vitest";
import { calculateScore } from "@/modules/results/domain/correction";
import { getAttemptResult } from "@/modules/results/application/queries/get-attempt-result";

const student = { userId: "stu-1", role: "STUDENT" as const };

describe("calculateScore (PB11)", () => {
  it("computes simple percent without weights", () => {
    expect(calculateScore([])).toEqual({ correct: 0, total: 0, scorePct: 0 });
    expect(
      calculateScore([
        { selectedAlternativeId: "a", correctAlternativeId: "a" },
        { selectedAlternativeId: "x", correctAlternativeId: "y" },
        { selectedAlternativeId: null, correctAlternativeId: "z" },
      ]),
    ).toEqual({ correct: 1, total: 3, scorePct: 33 });
  });
});

describe("getAttemptResult disclosure (PB11 / RN06)", () => {
  function deps(key = true, perf = true) {
    return {
      findAttempt: async () => ({
        id: "att-1",
        examId: "exam-1",
        studentId: "stu-1",
        status: "COMPLETED",
        score: 50,
      }),
      findExamFlags: async () => ({
        id: "exam-1",
        title: "T",
        showAnswerKeyAfterSubmission: key,
        showPerformanceAfterSubmission: perf,
      }),
      listResultRows: async () => [
        { position: 1, selectedLabel: "A", correctLabel: "A" },
        { position: 2, selectedLabel: "A", correctLabel: "B" },
      ],
    };
  }

  it("discloses each block only under its own flag", async () => {
    const both = await getAttemptResult(deps(true, true), student, "att-1");
    expect(both.performance?.scorePct).toBe(50);
    expect(both.answerKey).toHaveLength(2);
    expect(both.answerKey?.[0]).toEqual({
      position: 1,
      selectedLabel: "A",
      correctLabel: "A",
      hit: true,
    });

    const none = await getAttemptResult(deps(false, false), student, "att-1");
    expect(none.performance).toBeUndefined();
    expect(none.answerKey).toBeUndefined();

    const perfOnly = await getAttemptResult(deps(false, true), student, "att-1");
    expect(perfOnly.performance).toBeDefined();
    expect(perfOnly.answerKey).toBeUndefined();
  });

  it("blocks other students, anonymous and unfinished attempts", async () => {
    await expect(
      getAttemptResult(deps(), { userId: "other", role: "STUDENT" }, "att-1"),
    ).rejects.toMatchObject({ code: "ATTEMPT_NOT_FOUND" });
    await expect(getAttemptResult(deps(), null, "att-1")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    const unfinished = {
      ...deps(),
      findAttempt: async () => ({
        id: "att-1",
        examId: "exam-1",
        studentId: "stu-1",
        status: "IN_PROGRESS",
        score: null as number | null,
      }),
    };
    await expect(getAttemptResult(unfinished, student, "att-1")).rejects.toMatchObject({
      code: "ATTEMPT_FINISHED",
    });
  });
});
