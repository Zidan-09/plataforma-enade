import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { AttemptError } from "@/modules/assessments/domain/attempt";
import { startAttempt } from "@/modules/assessments/application/use-cases/start-attempt";
import { getAttemptView } from "@/modules/assessments/application/queries/get-attempt-view";
import { findOrCreateAttempt } from "@/modules/assessments/infrastructure/attempt-repository";
import { findAttemptById, listAttemptAnswers } from "@/modules/assessments/infrastructure/attempt-repository";
import { attemptErrorMessage } from "@/modules/assessments/presentation/attempt-messages";
import {
  findPublishedExamById,
  loadExamSnapshotForStudent,
} from "@/modules/exams/infrastructure/exam-repository";
import { SubmitButton } from "./answer-forms";
import { PageHeader } from "../../../../_components/ui";
import { Icon } from "../../../../_components/icons";

export const metadata: Metadata = { title: "Prova" };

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
            <PageHeader
              title="Prova indisponível"
              breadcrumb={[
                { label: "Provas disponíveis", href: "/student" },
                { label: "Prova indisponível" },
              ]}
            />
            <p role="alert" className="alert">
              {attemptErrorMessage(err)}
            </p>
            <div className="actions-row">
              <Link className="btn btn-secondary" href="/student">
                <Icon name="arrowLeft" size={16} /> Voltar à lista
              </Link>
            </div>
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
        <PageHeader
          title={view.examTitle}
          description={`Prova finalizada — ${view.answeredCount} de ${view.total} respondidas.`}
          breadcrumb={[
            { label: "Provas disponíveis", href: "/student" },
            { label: view.examTitle },
          ]}
          actions={
            <>
              <Link className="btn btn-primary" href={`/student/exams/${examId}/result`}>
                Ver gabarito e desempenho
              </Link>
              <Link className="btn btn-secondary" href="/student">Voltar à lista</Link>
            </>
          }
        />
      </>
    );
  }

  const firstOpen = view.questions.find((q) => !q.selectedAlternativeId) ?? view.questions[0];
  const pct = view.total === 0 ? 0 : Math.round((view.answeredCount / view.total) * 100);
  return (
    <>
      <PageHeader
        title={view.examTitle}
        description="Responda todas as questões e finalize. Após finalizar não é possível alterar."
        breadcrumb={[
          { label: "Provas disponíveis", href: "/student" },
          { label: view.examTitle },
        ]}
        actions={
          <Link className="btn btn-primary" href={`/student/exams/${examId}/q/${firstOpen.position}`}>
            {view.answeredCount === 0 ? "Começar agora" : `Continuar (${view.answeredCount}/${view.total})`}
          </Link>
        }
      />
      <section className="card" aria-label="Progresso da prova">
        <div className="progress-meta">
          <span>
            <strong>{view.answeredCount}/{view.total}</strong> questões respondidas
          </span>
          <span aria-hidden="true">{pct}%</span>
        </div>
        <div
          className="progress progress-block"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${view.answeredCount} de ${view.total} questões respondidas`}
        >
          <div style={{ width: `${pct}%` }} />
        </div>
      </section>
      <section className="card question-nav-card" aria-label="Mapa de questões">
        <div className="section-head mb-14">
          <h2 className="section-title">Mapa de questões</h2>
          <span className="hint">Verde = respondida · clique para navegar</span>
        </div>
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
