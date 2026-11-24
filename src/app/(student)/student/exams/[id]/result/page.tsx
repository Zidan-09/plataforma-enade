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
    <main>
      <h1>Resultado</h1>
      {result === null ? <p role="alert">Resultado indisponível.</p> : null}
      {result?.performance ? (
        <section>
          <h2>Desempenho</h2>
          <p>
            {result.performance.correct} de {result.performance.total} corretas —{" "}
            {result.performance.scorePct}%
          </p>
        </section>
      ) : (
        <p>Desempenho não liberado para esta prova.</p>
      )}
      {result?.answerKey ? (
        <section>
          <h2>Gabarito</h2>
          <ol>
            {result.answerKey.map((entry) => (
              <li key={entry.position}>
                Questão {entry.position}: você marcou {entry.selectedLabel ?? "—"};
                correta: {entry.correctLabel} {entry.hit ? "(acertou)" : "(errou)"}
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <p>Gabarito não liberado para esta prova.</p>
      )}
      <p>
        <Link href={`/student/exams/${examId}`}>Voltar à prova</Link>
      </p>
    </main>
  );
}
