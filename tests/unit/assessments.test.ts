import { describe, expect, it } from "vitest";
import { assertAnswerable } from "@/modules/assessments/domain/attempt";
import { startAttempt } from "@/modules/assessments/application/use-cases/start-attempt";
import { saveAnswer } from "@/modules/assessments/application/use-cases/save-answer";
import { submitAttempt } from "@/modules/assessments/application/use-cases/submit-attempt";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";

const student = { userId: "stu-1", role: "STUDENT" as const };

describe("attempt domain (PB09)", () => {
  it("answers only while IN_PROGRESS", () => {
    expect(() => assertAnswerable("IN_PROGRESS")).not.toThrow();
    expect(() => assertAnswerable("COMPLETED")).toThrow(
      expect.objectContaining({ code: "ATTEMPT_FINISHED" }),
    );
  });
});

describe("startAttempt (PB09 / RN03)", () => {
  function deps(status = "PUBLISHED", existing: { id: string; status: string } | null = null) {
    return {
      findPublishedExam: async (id: string) => ({ id, status }),
      findOrCreateAttempt: async (examId: string, studentId: string) => {
        if (existing) return { record: { id: existing.id, status: existing.status }, created: false };
        return { record: { id: `att-${examId}-${studentId}`, status: "IN_PROGRESS" }, created: true };
      },
    };
  }

  it("starts published exams and resumes existing ones", async () => {
    const first = await startAttempt(deps(), student, "exam-1");
    expect(first).toEqual({ attemptId: "att-exam-1-stu-1", resumed: false });
    const resumed = await startAttempt(
      deps("PUBLISHED", { id: "att-old", status: "IN_PROGRESS" }),
      student,
      "exam-1",
    );
    expect(resumed).toEqual({ attemptId: "att-old", resumed: true });
  });

  it("refuses non-published exams and anonymous users", async () => {
    await expect(startAttempt(deps("DRAFT"), student, "exam-1")).rejects.toMatchObject({
      code: "EXAM_NOT_PUBLISHED",
    });
    await expect(startAttempt(deps(), null, "exam-1")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});

describe("saveAnswer (PB09 / RN04)", () => {
  function deps() {
    return {
      findAttempt: async () => ({
        id: "att-1",
        examId: "exam-1",
        studentId: "stu-1",
        status: "IN_PROGRESS",
      }),
      findExamQuestion: async () => ({ id: "eq-1", examId: "exam-1", snapshotId: "snap-1" }),
      alternativeBelongsToSnapshot: async (alt: string, snap: string) =>
        alt === "alt-ok" && snap === "snap-1",
      upsertAnswer: async () => {},
    };
  }

  it("saves belonging answers and rejects foreign ones", async () => {
    await expect(
      saveAnswer(deps(), student, { attemptId: "att-1", examQuestionId: "eq-1", alternativeId: "alt-ok" }),
    ).resolves.toBeUndefined();
    await expect(
      saveAnswer(deps(), student, { attemptId: "att-1", examQuestionId: "eq-1", alternativeId: "alt-no" }),
    ).rejects.toMatchObject({ code: "FOREIGN_ALTERNATIVE" });
    await expect(
      saveAnswer(
        {
          ...deps(),
          findExamQuestion: async () => ({ id: "eq-x", examId: "other", snapshotId: "s" }),
        },
        student,
        { attemptId: "att-1", examQuestionId: "eq-x", alternativeId: "alt-ok" },
      ),
    ).rejects.toMatchObject({ code: "FOREIGN_QUESTION" });
  });

  it("rejects finished attempts and other students' attempts", async () => {
    await expect(
      saveAnswer(
        {
          ...deps(),
          findAttempt: async () => ({
            id: "att-1",
            examId: "exam-1",
            studentId: "stu-1",
            status: "COMPLETED",
          }),
        },
        student,
        { attemptId: "att-1", examQuestionId: "eq-1", alternativeId: "alt-ok" },
      ),
    ).rejects.toMatchObject({ code: "ATTEMPT_FINISHED" });
    await expect(
      saveAnswer(
        {
          ...deps(),
          findAttempt: async () => ({
            id: "att-1",
            examId: "exam-1",
            studentId: "other",
            status: "IN_PROGRESS",
          }),
        },
        student,
        { attemptId: "att-1", examQuestionId: "eq-1", alternativeId: "alt-ok" },
      ),
    ).rejects.toMatchObject({ code: "ATTEMPT_NOT_FOUND" });
  });
});

describe("submitAttempt (PB09 / RN05)", () => {
  function deps(status = "IN_PROGRESS", answered = 2, total = 2) {
    return {
      findAttempt: async () => ({ id: "att-1", examId: "exam-1", studentId: "stu-1", status }),
      countAnswered: async () => answered,
      countExamQuestions: async () => total,
      completeAttempt: async () => true,
      listScoringPairs: async () => [],
      persistScore: async () => {},
    };
  }

  it("requires all answered and stays idempotent", async () => {
    await expect(submitAttempt(deps("IN_PROGRESS", 1, 2), student, "att-1")).rejects.toMatchObject({
      code: "INCOMPLETE_ANSWERS",
    });
    await expect(submitAttempt(deps(), student, "att-1")).resolves.toEqual({ completed: true });
    await expect(submitAttempt(deps("COMPLETED"), student, "att-1")).resolves.toEqual({
      completed: true,
    });
  });
});

describe("getAttemptView without key (PB09)", () => {
  it("maps positions, selection and counts with zero key material", async () => {
    const view = await getAttemptView(
      {
        findAttempt: async () => ({ id: "att-1", examId: "exam-1", studentId: "stu-1", status: "IN_PROGRESS" }),
        loadExamSnapshot: async () => ({
          id: "exam-1",
          title: "T",
          questions: [
            {
              examQuestionId: "eq-1",
              position: 1,
              statement: "Q1?",
              alternatives: [{ id: "a1", label: "A", content: "a" }],
            },
          ],
        }),
        listAnswers: async () => [{ examQuestionId: "eq-1", selectedAlternativeId: "a1" }],
      },
      student,
      "att-1",
    );
    expect(view.answeredCount).toBe(1);
    expect(view.total).toBe(1);
    expect(view.questions[0].selectedAlternativeId).toBe("a1");
    expect(JSON.stringify(view)).not.toContain("isCorrect");
  });
});
