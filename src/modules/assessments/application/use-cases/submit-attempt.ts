import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAuthenticated, type SessionData } from "@/modules/identity/domain/policies";
import {
  AttemptError,
  ATTEMPT_ERROR_CODES,
  type AttemptStatus,
} from "../../domain/attempt";

export type SubmitAttemptDeps = {
  findAttempt: (id: string) => Promise<{
    id: string;
    examId: string;
    studentId: string;
    status: string;
  } | null>;
  countAnswered: (attemptId: string) => Promise<number>;
  countExamQuestions: (examId: string) => Promise<number>;
  completeAttempt: (attemptId: string) => Promise<boolean>;
};

/**
 * RN05: finalização no servidor, idempotente, exigindo todas as
 * questões respondidas (decisão PB09: sem entrega com brancos).
 */
export async function submitAttempt(
  deps: SubmitAttemptDeps,
  session: SessionData | null,
  attemptId: string,
): Promise<{ completed: boolean }> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const attempt = await deps.findAttempt(attemptId);
  if (!attempt || attempt.studentId !== session.userId) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "tentativa não encontrada");
  }
  if ((attempt.status as AttemptStatus) === "COMPLETED") {
    return { completed: true };
  }
  const [answered, total] = await Promise.all([
    deps.countAnswered(attemptId),
    deps.countExamQuestions(attempt.examId),
  ]);
  if (answered < total) {
    throw new AttemptError(
      ATTEMPT_ERROR_CODES.INCOMPLETE_ANSWERS,
      `faltam ${total - answered} respostas`,
    );
  }
  await deps.completeAttempt(attemptId);
  return { completed: true };
}
