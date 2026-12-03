import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";
import {
  findAttemptById,
  listAttemptAnswers,
} from "@/modules/assessments/infrastructure/attempt-repository";
import { loadExamSnapshotForStudent } from "@/modules/exams/infrastructure/exam-repository";
import { PageHeader } from "@/app/_components/ui";
import { AnswerForm, SubmitButton } from "../../answer-forms";

export const metadata: Metadata = { title: "Questão" };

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
  const nextPosition = position < view.total ? position + 1 : 0;
  const previousPosition = position > 1 ? position - 1 : 0;
  const pct = view.total === 0 ? 0 : Math.round((view.answeredCount / view.total) * 100);
  const answered = question.selectedAlternativeId !== null;

  return (
    <>
      <PageHeader
        title={`Questão ${question.position} de ${view.total}`}
        description={view.examTitle}
        breadcrumb={[
          { label: "Provas disponíveis", href: "/student" },
          { label: view.examTitle, href: `/student/exams/${examId}` },
          { label: `Questão ${question.position}` },
        ]}
      />
      <div className="progress-meta" aria-hidden="true">
        <span>
          <strong>{view.answeredCount}/{view.total}</strong> respondidas
        </span>
        <span>{pct}%</span>
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${view.answeredCount} de ${view.total} questões respondidas`}
      >
        <div style={{ width: `${pct}%` }} />
      </div>
      <nav className="card question-nav-card" aria-label="Questões da prova">
        <ol className="pills">
          {view.questions.map((q) => (
            <li
              key={q.examQuestionId}
              className={`pill${q.selectedAlternativeId ? " done" : ""}${q.position === position ? " current" : ""}`}
            >
              <Link
                href={`/student/exams/${examId}/q/${q.position}`}
                aria-label={`Questão ${q.position}${q.selectedAlternativeId ? " (respondida)" : ""}${q.position === position ? " (atual)" : ""}`}
                aria-current={q.position === position ? "page" : undefined}
              >
                {q.position}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <article className="q-card" aria-labelledby="question-title">
        <div className="meta-row">
          <span className={`badge ${answered ? "badge-completed" : "badge-pending"}`}>
            {answered ? "Respondida" : "Sem resposta"}
          </span>
        </div>
        <h2 id="question-title" className="visually-hidden">
          Enunciado da questão {question.position}
        </h2>
        <p className="q-statement">{question.statement}</p>
        <AnswerForm
          attemptId={view.attemptId}
          examQuestionId={question.examQuestionId}
          examId={examId}
          nextPosition={nextPosition}
          previousPosition={previousPosition}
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
