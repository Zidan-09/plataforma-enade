import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { AttemptError } from "@/modules/assessments/domain/attempt";
import { startAttempt } from "@/modules/assessments/application/use-cases/start-attempt";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";
import { findOrCreateAttempt } from "@/modules/assessments/infrastructure/attempt-repository";
import { findAttemptById, listAttemptAnswers } from "@/modules/assessments/infrastructure/attempt-repository";
import {
  findPublishedExamById,
  loadExamSnapshotForStudent,
} from "@/modules/exams/infrastructure/exam-repository";
import { SubmitButton } from "./answer-forms";

async function resolveAttempt(examId: string, studentId: string) {
  const { prisma } = await import("@/shared/infrastructure/db");
  return prisma.attempt.findUnique({
    where: { studentId_examId: { studentId, examId } },
  });
}

export default async function StudentExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const { id: examId } = await params;

  // Retoma IN_PROGRESS existente; senão inicia (só PUBLISHED).
  const existing = await resolveAttempt(examId, session.userId);
  let attemptId: string;
  if (existing) {
    attemptId = existing.id;
  } else {
    try {
      const started = await startAttempt(
        {
          findPublishedExam: findPublishedExamById,
          findOrCreateAttempt,
        },
        session,
        examId,
      );
      attemptId = started.attemptId;
    } catch (err) {
      if (err instanceof AttemptError) {
        return (
          <main>
            <h1>Prova indisponível</h1>
            <p>{err.message}</p>
            <p>
              <Link href="/student">Voltar à lista</Link>
            </p>
          </main>
        );
      }
      throw err;
    }
  }

  const view = await getAttemptView(
    {
      findAttempt: findAttemptById,
      loadExamSnapshot: loadExamSnapshotForStudent,
      listAnswers: listAttemptAnswers,
    },
    session,
    attemptId,
  );

  if (view.status === "COMPLETED") {
    return (
      <main>
        <h1>{view.examTitle} — finalizada</h1>
        <p>
          Você respondeu {view.answeredCount} de {view.total}.
        </p>
        <p>
          <Link href={`/student/exams/${examId}/result`}>Ver gabarito e desempenho</Link>
        </p>
        <p>
          <Link href="/student">Voltar à lista</Link>
        </p>
      </main>
    );
  }

  const firstOpen = view.questions.find((q) => !q.selectedAlternativeId) ?? view.questions[0];
  return (
    <main>
      <h1>{view.examTitle}</h1>
      <p>
        Respondidas: {view.answeredCount}/{view.total}
      </p>
      <ol>
        {view.questions.map((q) => (
          <li key={q.examQuestionId}>
            <Link href={`/student/exams/${examId}/q/${q.position}`}>
              Questão {q.position}
              {q.selectedAlternativeId ? " (respondida)" : ""}
            </Link>
          </li>
        ))}
      </ol>
      <p>
        <Link href={`/student/exams/${examId}/q/${firstOpen.position}`}>
          {view.answeredCount === 0 ? "Começar" : "Continuar"}
        </Link>
      </p>
      <SubmitButton
        attemptId={view.attemptId}
        examId={examId}
        answered={view.answeredCount}
        total={view.total}
      />
    </main>
  );
}
