import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/shared/infrastructure/db";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getAttemptResult } from "@/modules/results/application/queries/get-attempt-result";
import {
  findExamFlags,
  listResultRows,
} from "@/modules/results/infrastructure/result-repository";
import { findAttemptWithScore } from "@/modules/assessments/infrastructure/attempt-repository";
import { PageHeader, EmptyState } from "../../../../../_components/ui";
import { Icon } from "../../../../../_components/icons";

export const metadata: Metadata = { title: "Resultado" };

export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const { id: examId } = await params;
  const attempt = await findAttemptWithScore(examId, session.userId);
  if (!attempt) {
    redirect(`/student/exams/${examId}`);
  }

  let result = null;
  try {
    result = await getAttemptResult(
      {
        findAttempt: (aid: string) => prisma.attempt.findUnique({ where: { id: aid } }),
        findExamFlags,
        listResultRows,
      },
      session,
      attempt.id,
    );
  } catch {
    result = null;
  }

  const hits = result?.answerKey?.filter((entry) => entry.hit).length ?? 0;

  return (
    <>
      <PageHeader
        title="Resultado"
        breadcrumb={[
          { label: "Provas disponíveis", href: "/student" },
          { label: "Prova", href: `/student/exams/${examId}` },
          { label: "Resultado" },
        ]}
        actions={
          <Link className="btn btn-secondary" href={`/student/exams/${examId}`}>
            <Icon name="arrowLeft" size={16} /> Voltar à prova
          </Link>
        }
      />
      {result === null ? (
        <p role="alert" className="alert">
          Não foi possível carregar o resultado. Tente novamente mais tarde.
        </p>
      ) : null}
      {result?.performance ? (
        <section className="card score-panel" aria-labelledby="performance-title">
          <span className="badge badge-completed">Prova corrigida</span>
          <h2 className="section-title" id="performance-title">
            Seu desempenho
          </h2>
          <p className="score">{result.performance.scorePct}%</p>
          <p className="score-sub">
            {result.performance.correct} de {result.performance.total} corretas
          </p>
        </section>
      ) : (
        <EmptyState
          icon="chart"
          title="Desempenho não liberado"
          description="Esta prova não divulga a nota após a finalização."
        />
      )}
      {result?.answerKey ? (
        <section aria-labelledby="answer-key-title" className="stack-section">
          <div className="section-head mb-14">
            <h2 className="section-title" id="answer-key-title">
              Gabarito questão a questão
            </h2>
            <span className="hint">
              {hits} {hits === 1 ? "acerto" : "acertos"} em {result.answerKey.length}
            </span>
          </div>
          <div className="answer-table-wrap">
            <table className="answer-table">
              <caption className="visually-hidden">
                Comparação entre as suas respostas e o gabarito
              </caption>
              <thead>
                <tr>
                  <th scope="col">Questão</th>
                  <th scope="col">Sua resposta</th>
                  <th scope="col">Gabarito</th>
                  <th scope="col">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {result.answerKey.map((entry) => (
                  <tr key={entry.position}>
                    <th scope="row">Q{entry.position}</th>
                    <td>{entry.selectedLabel ?? "Não respondida"}</td>
                    <td>{entry.correctLabel}</td>
                    <td>
                      <span className={`answer-status ${entry.hit ? "hit" : "miss"}`}>
                        <span className="answer-status-icon" aria-hidden="true">
                          <Icon name={entry.hit ? "check" : "x"} size={13} strokeWidth={3} />
                        </span>
                        {entry.hit ? "Acertou" : "Errou"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          icon="lock"
          title="Gabarito não liberado"
          description="Esta prova não divulga o gabarito após a finalização."
        />
      )}
    </>
  );
}
