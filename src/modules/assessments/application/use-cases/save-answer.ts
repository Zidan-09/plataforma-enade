import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAuthenticated, type SessionData } from "@/modules/identity/domain/policies";
import {
  AttemptError,
  ATTEMPT_ERROR_CODES,
  assertAnswerable,
  type AttemptStatus,
} from "../../domain/attempt";

export type SaveAnswerDeps = {
  findAttempt: (id: string) => Promise<{
    id: string;
    examId: string;
    studentId: string;
    status: string;
  } | null>;
  findExamQuestion: (id: string) => Promise<{
    id: string;
    examId: string;
    snapshotId: string | null;
  } | null>;
  alternativeBelongsToSnapshot: (alternativeId: string, snapshotId: string) => Promise<boolean>;
  upsertAnswer: (attemptId: string, examQuestionId: string, alternativeId: string) => Promise<void>;
};

/**
 * RN04: registra/altera resposta somente da tentativa ativa do aluno,
 * de questão daquela prova e alternativa daquele snapshot. Sem
 * gabarito em nenhum ponto do fluxo.
 */
export async function saveAnswer(
  deps: SaveAnswerDeps,
  session: SessionData | null,
  input: { attemptId: string; examQuestionId: string; alternativeId: string },
): Promise<void> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const attempt = await deps.findAttempt(input.attemptId);
  if (!attempt || attempt.studentId !== session.userId) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.ATTEMPT_NOT_FOUND, "tentativa não encontrada");
  }
  assertAnswerable(attempt.status as AttemptStatus);

  const question = await deps.findExamQuestion(input.examQuestionId);
  if (!question || question.examId !== attempt.examId || !question.snapshotId) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.FOREIGN_QUESTION, "questão fora desta prova");
  }
  const belongs = await deps.alternativeBelongsToSnapshot(
    input.alternativeId,
    question.snapshotId,
  );
  if (!belongs) {
    throw new AttemptError(ATTEMPT_ERROR_CODES.FOREIGN_ALTERNATIVE, "alternativa fora desta questão");
  }
  await deps.upsertAnswer(input.attemptId, input.examQuestionId, input.alternativeId);
}
