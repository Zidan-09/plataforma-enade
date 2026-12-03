import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { loadExamForPublish } from "@/modules/exams/infrastructure/exam-repository";
import { ExamMetadataForm, ExamStatusButtons } from "./exam-forms";
import { StatusBadge } from "../../../../_components/status-badge";
import { PageHeader, Stat } from "../../../../_components/ui";

export const metadata: Metadata = { title: "Prova" };

function yesNo(value: boolean): string {
  return value ? "Sim" : "Não";
}

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const { id } = await params;
  const exam = await loadExamForPublish(id);
  if (!exam) {
    notFound();
  }
  const published = exam.status === "PUBLISHED";
  const questionCount = exam.questions.length;
  return (
    <>
      <PageHeader
        title={exam.title}
        description={`${exam.year} · ${exam.course}${exam.area ? ` · ${exam.area}` : ""} · ${questionCount} ${questionCount === 1 ? "questão" : "questões"} no snapshot.`}
        breadcrumb={[
          { label: "Início", href: "/admin" },
          { label: "Provas", href: "/admin/exams" },
          { label: exam.title },
        ]}
        actions={<ExamStatusButtons examId={exam.id} status={exam.status} />}
      />
      <p className="meta meta-row">
        <StatusBadge status={exam.status} />
        {published
          ? "Conteúdo congelado — não editável enquanto estiver publicada."
          : "Rascunho editável até a publicação."}
      </p>
      {published ? (
        <p className="status-ok" role="status">
          Prova publicada: conteúdo congelado por snapshot, visível para os alunos.
        </p>
      ) : null}
      <div className="stat-row" aria-label="Resumo da prova">
        <Stat value={questionCount} label="Questões no snapshot" />
        <Stat value={exam.year} label="Ano" />
        <Stat value={yesNo(published)} label="Publicada" />
      </div>
      <div className="section-head">
        <h2 className="section-title">Questões do snapshot ({questionCount})</h2>
      </div>
      <div className="stack">
        {exam.questions.map((q, i) => (
          <article className="q-card" key={q.id}>
            <p className="q-statement">
              <strong>Questão {i + 1}. </strong>
              {q.snapshot?.statement}
            </p>
            <ul className="stack plain-list">
              {q.snapshot?.alternatives.map((a) => (
                <li key={a.label} className="result-row">
                  <strong>{a.label})</strong> {a.content}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <section className="card" aria-labelledby="exam-meta-title">
        <h2 className="section-title mb-14" id="exam-meta-title">
          Metadados
        </h2>
        {published ? (
          <dl className="dl-grid">
            <div>
              <dt>Título</dt>
              <dd>{exam.title}</dd>
            </div>
            <div>
              <dt>Ano</dt>
              <dd>{exam.year}</dd>
            </div>
            <div>
              <dt>Curso</dt>
              <dd>{exam.course}</dd>
            </div>
            <div>
              <dt>Área</dt>
              <dd>{exam.area ?? "Não informada"}</dd>
            </div>
            <div>
              <dt>Divulgar gabarito</dt>
              <dd>{yesNo(exam.showAnswerKeyAfterSubmission)}</dd>
            </div>
            <div>
              <dt>Divulgar desempenho</dt>
              <dd>{yesNo(exam.showPerformanceAfterSubmission)}</dd>
            </div>
          </dl>
        ) : (
          <ExamMetadataForm
            examId={exam.id}
            exam={{
              title: exam.title,
              year: exam.year,
              course: exam.course,
              area: exam.area,
              showAnswerKeyAfterSubmission: exam.showAnswerKeyAfterSubmission,
              showPerformanceAfterSubmission: exam.showPerformanceAfterSubmission,
            }}
          />
        )}
      </section>
    </>
  );
}
