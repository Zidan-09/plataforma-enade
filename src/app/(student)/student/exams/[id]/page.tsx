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
          <>
            <div className="page-head">
              <div>
                <h1>Prova indisponível</h1>
              </div>
            </div>
            <p role="alert" className="alert">{err.message}</p>
            <p>
              <Link className="btn btn-secondary" href="/student">Voltar à lista</Link>
            </p>
          </>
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
      <>
        <div className="page-head">
          <div>
            <h1>{view.examTitle}</h1>
            <p className="lead">Prova finalizada — {view.answeredCount} de {view.total} respondidas.</p>
          </div>
        </div>
        <div className="actions-row">
          <Link className="btn btn-primary" href={`/student/exams/${examId}/result`}>
            Ver gabarito e desempenho
          </Link>
          <Link className="btn btn-secondary" href="/student">Voltar à lista</Link>
        </div>
      </>
    );
  }

  const firstOpen = view.questions.find((q) => !q.selectedAlternativeId) ?? view.questions[0];
  const pct = view.total === 0 ? 0 : Math.round((view.answeredCount / view.total) * 100);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{view.examTitle}</h1>
          <p className="lead">Respondidas: {view.answeredCount}/{view.total}</p>
        </div>
        <Link className="btn btn-primary" href={`/student/exams/${examId}/q/${firstOpen.position}`}>
          {view.answeredCount === 0 ? "Começar" : "Continuar"}
        </Link>
      </div>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${pct}%` }} />
      </div>
      <section className="card" aria-label="Questões da prova">
        <ol className="pills">
          {view.questions.map((q) => (
            <li
              key={q.examQuestionId}
              className={`pill${q.selectedAlternativeId ? " done" : ""}`}
            >
              <Link
                href={`/student/exams/${examId}/q/${q.position}`}
                aria-label={`Questão ${q.position}${q.selectedAlternativeId ? " (respondida)" : ""}`}
              >
                {q.position}
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <SubmitButton
        attemptId={view.attemptId}
        examId={examId}
        answered={view.answeredCount}
        total={view.total}
      />
    </>
  );
}
