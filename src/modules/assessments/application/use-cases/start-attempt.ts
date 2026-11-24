import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAuthenticated, type SessionData } from "@/modules/identity/domain/policies";
import { AttemptError, ATTEMPT_ERROR_CODES } from "../../domain/attempt";

export type StartAttemptDeps = {
  findPublishedExam: (id: string) => Promise<{ id: string; status: string } | null>;
  findOrCreateAttempt: (
    examId: string,
    studentId: string,
  ) => Promise<{ record: { id: string; status: string }; created: boolean }>;
};

/**
 * RF09/RN02/RN03: inicia (ou retoma) a tentativa única de prova
 * PUBLISHED. Qualquer perfil autenticado pode ter tentativa; a
 * autorização de conteúdo é da prova publicada.
 */
export async function startAttempt(
  deps: StartAttemptDeps,
  session: SessionData | null,
  examId: string,
): Promise<{ attemptId: string; resumed: boolean }> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const exam = await deps.findPublishedExam(examId);
  if (!exam || exam.status !== "PUBLISHED") {
    throw new AttemptError(
      ATTEMPT_ERROR_CODES.EXAM_NOT_PUBLISHED,
      "prova indisponível",
    );
  }
  const { record, created } = await deps.findOrCreateAttempt(examId, session.userId);
  return { attemptId: record.id, resumed: !created };
}
