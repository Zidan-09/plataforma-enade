import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";
import { DeleteQuestionButton, FinishReviewButton, ProcessButton } from "./review-actions";
import { EditExtractedForm } from "./edit-forms";
import { AnswerKeyForm } from "./answer-key-form";
import { StatusBadge } from "../../../../_components/status-badge";
import { AlertChips, worstSeverity } from "../../../../_components/alert-chips";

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
    <>
      <div className="page-head">
        <div>
          <h1>Revisão da extração</h1>
          <p className="lead">
            {vm.fileName} · <StatusBadge status={vm.status} />
            {vm.pageCount != null ? ` · ${vm.pageCount} páginas` : ""}
          </p>
        </div>
        <div className="actions-row">
          {(vm.status === "PENDING" || vm.status === "FAILED") && !vm.reviewedAt ? (
            <ProcessButton importId={vm.id} />
          ) : null}
          {!vm.reviewedAt &&
          (vm.pending.length > 0 || vm.ignored.length > 0) &&
          vm.answerKey.missingRequired === 0 ? (
            <FinishReviewButton importId={vm.id} />
          ) : null}
          {!vm.reviewedAt && vm.answerKey.missingRequired > 0 ? (
            <button
              className="btn btn-secondary"
              type="button"
              disabled
              title="Marque o gabarito de todas as questões com alternativas antes de concluir"
            >
              Concluir revisão ({vm.answerKey.missingRequired} gabarito
              {vm.answerKey.missingRequired === 1 ? "" : "s"} faltando)
            </button>
          ) : null}
        </div>
      </div>

      {vm.errorMessage ? <p role="alert" className="alert">{vm.errorMessage}</p> : null}
      {vm.reviewedAt ? (
        <p className="status-ok">Revisão concluída. O PDF temporário foi descartado.</p>
      ) : null}
      {!vm.reviewedAt && vm.answerKey.missingRequired > 0 ? (
        <p role="alert" className="alert">
          Faltam {vm.answerKey.missingRequired} gabarito
          {vm.answerKey.missingRequired === 1 ? "" : "s"}: abra cada questão
          abaixo, escolha a alternativa correta e clique em{" "}
          <strong>“Salvar gabarito”</strong>.
        </p>
      ) : null}

      <h2>
        Questões extraídas ({vm.pending.length}) · Gabarito: {vm.answerKey.marked} de{" "}
        {vm.answerKey.total} definidas{vm.answerKey.complete ? " (completo)" : " (incompleto)"}
      </h2>
      {!vm.reviewedAt && vm.pending.length > 0 ? (
        <div
          className="progress"
          role="progressbar"
          aria-valuenow={vm.answerKey.marked}
          aria-valuemin={0}
          aria-valuemax={vm.answerKey.total}
          aria-label="Progresso do gabarito"
        >
          <div
            style={{
              width: `${
                vm.answerKey.total === 0
                  ? 0
                  : Math.round((vm.answerKey.marked / vm.answerKey.total) * 100)
              }%`,
            }}
          />
        </div>
      ) : null}
      {vm.pending.length === 0 ? (
        <p className="empty">Nenhuma questão extraída.</p>
      ) : null}
      <div className="stack">
        {vm.pending.map((q, i) => {
          const severity = worstSeverity(q.alerts);
          return (
          <article
            className={`q-card${severity ? ` has-alert-${severity}` : ""}`}
            key={q.id}
          >
            <AlertChips alerts={q.alerts} />
            <p className="q-statement">
              <strong>
                {q.detectedNumber != null ? `${q.detectedNumber}. ` : `Questão ${i + 1}. `}
              </strong>
              {q.statement}
            </p>
            <p className="q-meta">
              pág. {q.page} · {q.method}
              {q.correctLabel ? (
                <> · correta: {q.correctLabel}</>
              ) : (
                <>
                  {" "}· <span className="badge badge-failed">sem gabarito</span>
                </>
              )}
            </p>
            <ul className="stack" style={{ listStyle: "none" }}>
              {q.alternatives.map((a) => (
                <li
                  key={a.label}
                  className="result-row"
                  style={
                    a.label === q.correctLabel
                      ? { background: "var(--green-soft)", borderColor: "#bbf7d0" }
                      : undefined
                  }
                >
                  <strong>{a.label})</strong> {a.content}
                </li>
              ))}
            </ul>
            {!vm.reviewedAt ? (
              <>
                <DeleteQuestionButton
                  extractedId={q.id}
                  importId={vm.id}
                  questionLabel={q.detectedNumber != null ? String(q.detectedNumber) : `Questão ${i + 1}`}
                  statementExcerpt={q.statement.length > 140 ? `${q.statement.slice(0, 140)}…` : q.statement}
                />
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
          </article>
          );
        })}
      </div>

      {vm.ignored.length > 0 ? (
        <section className="card">
          <h2>Ignoradas — conteúdo não textual ({vm.ignored.length})</h2>
          <p className="meta">Não entram no banco oficial e não podem ser aprovadas.</p>
          <ul className="meta">
            {vm.ignored.map((q) => (
              <li key={q.id}>
                Questão {q.detectedNumber ?? "?"} (pág. {q.page})
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
