"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError } from "@/modules/identity/domain/errors";
import { assertAuthenticated } from "@/modules/identity/domain/policies";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { AttemptError } from "@/modules/assessments/domain/attempt";
import { saveAnswer } from "@/modules/assessments/application/use-cases/save-answer";
import { submitAttempt } from "@/modules/assessments/application/use-cases/submit-attempt";
import {
  countAnswered,
  countExamQuestions,
  completeAttempt,
  findAttemptById,
  listAnswersWithSnapshotKey,
  persistScoreIfAbsent,
  upsertAnswer,
} from "@/modules/assessments/infrastructure/attempt-repository";
import {
  alternativeBelongsToSnapshot,
  findExamQuestionById,
} from "@/modules/exams/infrastructure/exam-repository";

export type AnswerActionState = { error: string | null; ok: boolean };

function toMessage(err: unknown): string {
  if (err instanceof AttemptError) return err.message;
  if (err instanceof AuthError) return "Sessão inválida. Entre novamente.";
  return "Falha temporária. Tente novamente.";
}

/**
 * RF09/RN04: salva a resposta da questão atual e avança.
 */
export async function saveAnswerAction(
  attemptId: string,
  examQuestionId: string,
  examId: string,
  nextPosition: number,
  _prev: AnswerActionState,
  formData: FormData,
): Promise<AnswerActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAuthenticated(session);
  } catch {
    return { error: "Sessão inválida. Entre novamente.", ok: false };
  }
  const alternativeId = String(formData.get("alternativeId") ?? "");
  if (!alternativeId) {
    return { error: "Selecione uma alternativa.", ok: false };
  }
  try {
    await saveAnswer(
      {
        findAttempt: findAttemptById,
        findExamQuestion: findExamQuestionById,
        alternativeBelongsToSnapshot,
        upsertAnswer,
      },
      session,
      { attemptId, examQuestionId, alternativeId },
    );
  } catch (err) {
    return { error: toMessage(err), ok: false };
  }
  revalidatePath(`/student/exams/${examId}`);
  redirect(`/student/exams/${examId}/q/${Math.max(nextPosition, 1)}`);
}

/**
 * RN05: finaliza exigindo todas respondidas; idempotente.
 */
export async function submitAttemptAction(
  attemptId: string,
  examId: string,
  _prev: AnswerActionState,
): Promise<AnswerActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAuthenticated(session);
  } catch {
    return { error: "Sessão inválida. Entre novamente.", ok: false };
  }
  try {
    await submitAttempt(
      {
        findAttempt: findAttemptById,
        countAnswered,
        countExamQuestions,
        completeAttempt,
        listScoringPairs: listAnswersWithSnapshotKey,
        persistScore: persistScoreIfAbsent,
      },
      session,
      attemptId,
    );
  } catch (err) {
    return { error: toMessage(err), ok: false };
  }
  revalidatePath(`/student/exams/${examId}`);
  redirect(`/student/exams/${examId}`);
}
