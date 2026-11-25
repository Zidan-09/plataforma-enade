import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/shared/infrastructure/db";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getAttemptResult } from "@/modules/results/application/queries/get-attempt-result";
import {
  findExamFlags,
  listResultRows,
} from "@/modules/results/infrastructure/result-repository";
import { findAttemptWithScore } from "@/modules/assessments/infrastructure/attempt-repository";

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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Resultado</h1>
        </div>
        <Link className="btn btn-secondary" href={`/student/exams/${examId}`}>
          Voltar à prova
        </Link>
      </div>
      {result === null ? <p role="alert" className="alert">Resultado indisponível.</p> : null}
      {result?.performance ? (
        <section className="card" aria-label="Desempenho" style={{ textAlign: "center" }}>
          <h2>Desempenho</h2>
          <p className="score">{result.performance.scorePct}%</p>
          <p className="meta">
            {result.performance.correct} de {result.performance.total} corretas
          </p>
        </section>
      ) : (
        <p className="empty">Desempenho não liberado para esta prova.</p>
      )}
      {result?.answerKey ? (
        <section aria-label="Gabarito">
          <h2>Gabarito</h2>
          <div className="stack">
            {result.answerKey.map((entry) => (
              <div key={entry.position} className={`result-row ${entry.hit ? "hit" : "miss"}`}>
                <strong>Q{entry.position}</strong>
                <span>
                  Você marcou {entry.selectedLabel ?? "—"}; correta: {entry.correctLabel}{" "}
                  {entry.hit ? "✓" : "✗"}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="empty">Gabarito não liberado para esta prova.</p>
      )}
    </>
  );
}
