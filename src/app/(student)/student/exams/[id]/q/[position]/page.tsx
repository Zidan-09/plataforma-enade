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
    <>
      <div className="page-head">
        <div>
          <h1>
            Questão {question.position} de {view.total}
          </h1>
          <p className="lead">{view.examTitle}</p>
        </div>
        <div className="actions-row">
          {position > 1 ? (
            <Link className="btn btn-secondary btn-sm" href={`/student/exams/${examId}/q/${position - 1}`}>
              ← Anterior
            </Link>
          ) : null}
          {position < view.total ? (
            <Link className="btn btn-secondary btn-sm" href={`/student/exams/${examId}/q/${position + 1}`}>
              Próxima →
            </Link>
          ) : null}
        </div>
      </div>
      <nav className="card" aria-label="Questões">
        <ol className="pills">
          {view.questions.map((q) => (
            <li
              key={q.examQuestionId}
              className={`pill${q.selectedAlternativeId ? " done" : ""}${q.position === position ? " current" : ""}`}
            >
              <Link
                href={`/student/exams/${examId}/q/${q.position}`}
                aria-label={`Questão ${q.position}${q.selectedAlternativeId ? " (respondida)" : ""}`}
                aria-current={q.position === position ? "page" : undefined}
              >
                {q.position}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <article className="q-card">
        <p className="q-statement">{question.statement}</p>
        <AnswerForm
          attemptId={view.attemptId}
          examQuestionId={question.examQuestionId}
          examId={examId}
          nextPosition={nextPosition}
          alternatives={question.alternatives}
          selected={question.selectedAlternativeId}
        />
      </article>
      <SubmitButton
        attemptId={view.attemptId}
        examId={examId}
        answered={view.answeredCount}
        total={view.total}
      />
    </>
  );
}
