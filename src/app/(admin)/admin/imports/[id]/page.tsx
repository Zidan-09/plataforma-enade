import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";
import { FinishReviewButton, ProcessButton } from "./review-actions";
import { EditExtractedForm } from "./edit-forms";
import { AnswerKeyForm } from "./answer-key-form";

export default async function ImportDetailPage({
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
  const imp = await findImportById(id);
  if (!imp) {
    notFound();
  }
  const rows = await listExtractedByImport(id);
  const vm = toReviewViewModel(imp, rows);

  return (
    <main>
      <h1>Revisão da extração</h1>
      <p>
        {vm.fileName} — {vm.status}
        {vm.pageCount != null ? ` — ${vm.pageCount} páginas` : ""}
      </p>
      {vm.errorMessage ? <p role="alert">{vm.errorMessage}</p> : null}
      {vm.reviewedAt ? (
        <p>Revisão concluída. O PDF temporário foi descartado.</p>
      ) : null}

      {(vm.status === "PENDING" || vm.status === "FAILED") && !vm.reviewedAt ? (
        <ProcessButton importId={vm.id} />
      ) : null}

      <h2>Questões extraídas ({vm.pending.length})</h2>
      <p>
        Gabarito: {vm.answerKey.marked} de {vm.answerKey.total} definidas
        {vm.answerKey.complete ? " (completo)" : " (incompleto)"}
      </p>
      {vm.pending.length === 0 ? <p>Nenhuma questão extraída.</p> : null}
      <ol>
        {vm.pending.map((q) => (
          <li key={q.id}>
            <p>
              {q.detectedNumber != null ? `${q.detectedNumber}. ` : ""}{q.statement}
              {" "}(pág. {q.page}, {q.method})
            </p>
            <ul>
              {q.alternatives.map((a) => (
                <li key={a.label}>
                  {a.label}) {a.content}
                </li>
              ))}
            </ul>
            {q.alerts.length > 0 ? <p>Alertas: {q.alerts.join(", ")}</p> : null}
            {!vm.reviewedAt ? (
              <>
                <AnswerKeyForm
                  extractedId={q.id}
                  importId={vm.id}
                  alternatives={q.alternatives}
                  current={q.correctLabel}
                />
                <EditExtractedForm
                  extractedId={q.id}
                  importId={vm.id}
                  initialNumber={q.detectedNumber}
                  initialStatement={q.statement}
                  initialAlternatives={q.alternatives}
                />
              </>
            ) : null}
          </li>
        ))}
      </ol>

      {vm.ignored.length > 0 ? (
        <>
          <h2>Ignoradas — conteúdo não textual ({vm.ignored.length})</h2>
          <p>Não entram no banco oficial e não podem ser aprovadas.</p>
          <ul>
            {vm.ignored.map((q) => (
              <li key={q.id}>
                Questão {q.detectedNumber ?? "?"} (pág. {q.page})
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {!vm.reviewedAt && (vm.pending.length > 0 || vm.ignored.length > 0) ? (
        <FinishReviewButton importId={vm.id} />
      ) : null}
    </main>
  );
}
