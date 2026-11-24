import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { loadExamForPublish } from "@/modules/exams/infrastructure/exam-repository";
import { ExamMetadataForm, ExamStatusButtons } from "./exam-forms";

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
    <main>
      <h1>
        {exam.title} ({exam.year}, {exam.course}) — {exam.status}
      </h1>
      {exam.status === "PUBLISHED" ? (
        <p>Prova publicada: conteúdo congelado, não editável.</p>
      ) : null}
      <ExamStatusButtons examId={exam.id} status={exam.status} />
      <h2>Questões do snapshot ({exam.questions.length})</h2>
      <ol>
        {exam.questions.map((q) => (
          <li key={q.id}>
            {q.snapshot?.statement}
            <ul>
              {q.snapshot?.alternatives.map((a) => (
                <li key={a.label}>
                  {a.label}) {a.content}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <h2>Metadados</h2>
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
    </main>
  );
}
