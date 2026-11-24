import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAuthenticated, type SessionData } from "@/modules/identity/domain/policies";
import { AttemptError, ATTEMPT_ERROR_CODES } from "@/modules/assessments/domain/attempt";
import { calculateScore } from "../../domain/correction";

export type ResultAnswerKeyEntry = {
  position: number;
  selectedLabel: string | null;
  correctLabel: string | null;
  hit: boolean;
};

export type AttemptResultDTO = {
  attemptId: string;
  examTitle: string;
  /** Presente só se showPerformanceAfterSubmission (RN06). */
  performance?: { correct: number; total: number; scorePct: number };
  /** Presente só se showAnswerKeyAfterSubmission (RN06). */
  answerKey?: ResultAnswerKeyEntry[];
};

export type AttemptResultDeps = {
  findAttempt: (id: string) => Promise<{
    id: string;
    examId: string;
    studentId: string;
    status: string;
    score: number | null;
  } | null>;
  findExamFlags: (examId: string) => Promise<{
    id: string;
    title: string;
    showAnswerKeyAfterSubmission: boolean;
    showPerformanceAfterSubmission: boolean;
  } | null>;
  listResultRows: (attemptId: string) => Promise<
    {
      position: number;
      selectedLabel: string | null;
      correctLabel: string | null;
    }[]
  >;
};

/**
 * RF11/RN06: divulgação independente por flag, só ao dono e só após
 * a finalização. Sem flag, o bloco correspondente é omitido.
 */
export async function getAttemptResult(
  deps: AttemptResultDeps,
  session: SessionData | null,
  attemptId: string,
): Promise<AttemptResultDTO> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const attempt = await deps.findAttempt(attemptId);
  if (!attempt || attempt.studentId !== session.userId) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "tentativa não encontrada");
  }
  if (attempt.status !== "COMPLETED") {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_FINISHED, "prova ainda não finalizada");
  }
  const exam = await deps.findExamFlags(attempt.examId);
  if (!exam) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "prova não encontrada");
  }

  const dto: AttemptResultDTO = { attemptId, examTitle: exam.title };
  if (exam.showPerformanceAfterSubmission) {
    const rows = await deps.listResultRows(attemptId);
    const pairs = rows.map((r) => ({
      selectedAlternativeId: r.selectedLabel,
      correctAlternativeId: r.correctLabel,
    }));
    const { correct, total, scorePct } = calculateScore(pairs);
    dto.performance = {
      correct,
      total,
      scorePct: attempt.score ?? scorePct,
    };
  }
  if (exam.showAnswerKeyAfterSubmission) {
    const rows = await deps.listResultRows(attemptId);
    dto.answerKey = rows.map((r) => ({
      position: r.position,
      selectedLabel: r.selectedLabel,
      correctLabel: r.correctLabel,
      hit: r.selectedLabel != null && r.selectedLabel === r.correctLabel,
    }));
  }
  return dto;
}
