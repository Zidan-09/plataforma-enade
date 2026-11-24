import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";
import {
  findAttemptById,
  listAttemptAnswers,
} from "@/modules/assessments/infrastructure/attempt-repository";
import { loadExamSnapshotForStudent } from "@/modules/exams/infrastructure/exam-repository";
import { AnswerForm, SubmitButton } from "../../answer-forms";

async function resolveAttempt(examId: string, studentId: string) {
  const { prisma } = await import("@/shared/infrastructure/db");
  return prisma.attempt.findUnique({
    where: { studentId_examId: { studentId, examId } },
  });
}

export default async function QuestionPage({
  params,
}: {
  params: Promise<{ id: string; position: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const { id: examId, position: positionRaw } = await params;
  const position = Number(positionRaw);

  const existing = await resolveAttempt(examId, session.userId);
  if (!existing) {
    redirect(`/student/exams/${examId}`);
  }
  const view = await getAttemptView(
    {
      findAttempt: findAttemptById,
      loadExamSnapshot: loadExamSnapshotForStudent,
      listAnswers: listAttemptAnswers,
    },
    session,
    existing.id,
  );
  if (view.status === "COMPLETED") {
    redirect(`/student/exams/${examId}`);
  }
  const question = view.questions.find((q) => q.position === position);
  if (!question) {
    notFound();
  }
  const nextPosition = position < view.total ? position + 1 : position;

  return (
    <main>
      <h1>
        {view.examTitle} — questão {question.position}/{view.total}
      </h1>
      <nav aria-label="Questões">
        <ol>
          {view.questions.map((q) => (
            <li key={q.examQuestionId}>
              <Link href={`/student/exams/${examId}/q/${q.position}`}>
                {q.position}
                {q.selectedAlternativeId ? "*" : ""}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <p>{question.statement}</p>
      <AnswerForm
        attemptId={view.attemptId}
        examQuestionId={question.examQuestionId}
        examId={examId}
        nextPosition={nextPosition}
        alternatives={question.alternatives}
        selected={question.selectedAlternativeId}
      />
      <p>
        {position > 1 ? (
          <Link href={`/student/exams/${examId}/q/${position - 1}`}>Anterior</Link>
        ) : null}{" "}
        {position < view.total ? (
          <Link href={`/student/exams/${examId}/q/${position + 1}`}>Próxima</Link>
        ) : null}{" "}
        <Link href={`/student/exams/${examId}`}>Visão geral</Link>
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
