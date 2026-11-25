import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { loadExamForPublish } from "@/modules/exams/infrastructure/exam-repository";
import { ExamMetadataForm, ExamStatusButtons } from "./exam-forms";
import { StatusBadge } from "../../../../_components/status-badge";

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
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{exam.title}</h1>
          <p className="lead">
            <StatusBadge status={exam.status} /> · {exam.year} · {exam.course}
            {exam.area ? ` · ${exam.area}` : ""}
          </p>
        </div>
        <div className="actions-row">
          <ExamStatusButtons examId={exam.id} status={exam.status} />
        </div>
      </div>
      {exam.status === "PUBLISHED" ? (
        <p className="status-ok">Prova publicada: conteúdo congelado, não editável.</p>
      ) : null}
      <h2>Questões do snapshot ({exam.questions.length})</h2>
      <div className="stack">
        {exam.questions.map((q, i) => (
          <article className="q-card" key={q.id}>
            <p className="q-statement">
              <strong>Questão {i + 1}. </strong>
              {q.snapshot?.statement}
            </p>
            <ul className="stack" style={{ listStyle: "none" }}>
              {q.snapshot?.alternatives.map((a) => (
                <li key={a.label} className="result-row">
                  <strong>{a.label})</strong> {a.content}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <section className="card" aria-label="Metadados da prova">
        <h2>Metadados</h2>
        <div style={{ marginTop: 12 }}>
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
            editable={exam.status !== "PUBLISHED"}
          />
        </div>
      </section>
    </>
  );
}
