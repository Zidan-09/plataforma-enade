import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAuthenticated, type SessionData } from "@/modules/identity/domain/policies";
import { AttemptError, ATTEMPT_ERROR_CODES } from "../../domain/attempt";

export type AttemptQuestionDTO = {
  examQuestionId: string;
  position: number;
  statement: string;
  alternatives: { id: string; label: string; content: string }[];
  selectedAlternativeId: string | null;
};

export type AttemptViewDTO = {
  attemptId: string;
  examId: string;
  examTitle: string;
  status: "IN_PROGRESS" | "COMPLETED";
  questions: AttemptQuestionDTO[];
  answeredCount: number;
  total: number;
};

export type AttemptViewDeps = {
  findAttempt: (id: string) => Promise<{
    id: string;
    examId: string;
    studentId: string;
    status: string;
  } | null>;
  loadExamSnapshot: (examId: string) => Promise<{
    id: string;
    title: string;
    questions: {
      examQuestionId: string;
      position: number;
      statement: string;
      alternatives: { id: string; label: string; content: string }[];
    }[];
  } | null>;
  listAnswers: (attemptId: string) => Promise<
    { examQuestionId: string; selectedAlternativeId: string | null }[]
  >;
};

/**
 * Visão da tentativa para o aluno: snapshot congelado SEM isCorrect
 * em nenhum nível. Serve 1 questão por tela (navegação por posição).
 */
export async function getAttemptView(
  deps: AttemptViewDeps,
  session: SessionData | null,
  attemptId: string,
): Promise<AttemptViewDTO> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const attempt = await deps.findAttempt(attemptId);
  if (!attempt || attempt.studentId !== session.userId) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "tentativa não encontrada");
  }
  const exam = await deps.loadExamSnapshot(attempt.examId);
  if (!exam) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "prova não encontrada");
  }
  const answers = await deps.listAnswers(attemptId);
  const selected = new Map(answers.map((a) => [a.examQuestionId, a.selectedAlternativeId]));
  const questions = exam.questions.map((q) => ({
    examQuestionId: q.examQuestionId,
    position: q.position,
    statement: q.statement,
    alternatives: q.alternatives,
    selectedAlternativeId: selected.get(q.examQuestionId) ?? null,
  }));
  const answeredCount = questions.filter((q) => q.selectedAlternativeId).length;
  return {
    attemptId: attempt.id,
    examId: attempt.examId,
    examTitle: exam.title,
    status: attempt.status as AttemptViewDTO["status"],
    questions,
    answeredCount,
    total: questions.length,
  };
}
