import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";
import { DeleteQuestionButton, FinishReviewButton, ProcessButton } from "./review-actions";
import { EditExtractedForm } from "./edit-forms";
import { AnswerKeyForm } from "./answer-key-form";
import { StatusBadge } from "../../../../_components/status-badge";
import { AlertChips, worstSeverity } from "../../../../_components/alert-chips";
import { EmptyState, PageHeader, Stat } from "../../../../_components/ui";

export const metadata: Metadata = { title: "Revisão da importação" };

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
  const pct =
    vm.answerKey.total === 0
      ? 0
      : Math.round((vm.answerKey.marked / vm.answerKey.total) * 100);

  return (
    <>
      <PageHeader
        title="Revisão da extração"
        description={`${vm.fileName} · ${vm.pageCount != null ? `${vm.pageCount} páginas · ` : ""}verifique o texto e defina o gabarito de cada questão.`}
        breadcrumb={[
          { label: "Início", href: "/admin" },
          { label: "Importações", href: "/admin/imports" },
          { label: vm.fileName },
        ]}
        actions={
          <>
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
          </>
        }
      />

      <p className="meta meta-row">
        <StatusBadge status={vm.status} />
        {vm.reviewedAt ? "Revisão concluída — PDF temporário descartado." : "Revisão em andamento."}
      </p>

      {vm.errorMessage ? <p role="alert" className="alert">{vm.errorMessage}</p> : null}
      {vm.reviewedAt ? (
        <p className="status-ok" role="status">
          Revisão concluída. O PDF temporário foi descartado e as questões aprovadas já podem compor provas.
        </p>
      ) : null}
      {!vm.reviewedAt && vm.answerKey.missingRequired > 0 ? (
        <p role="alert" className="alert">
          Faltam {vm.answerKey.missingRequired} gabarito
          {vm.answerKey.missingRequired === 1 ? "" : "s"}: abra cada questão
          abaixo, escolha a alternativa correta e clique em{" "}
          <strong>“Salvar gabarito”</strong>.
        </p>
      ) : null}

      <div className="stat-row" role="status" aria-label="Resumo da revisão">
        <Stat value={vm.pending.length} label="Questões extraídas" />
        <Stat value={`${vm.answerKey.marked}/${vm.answerKey.total}`} label="Gabaritos definidos" />
        <Stat value={`${pct}%`} label="Progresso do gabarito" />
      </div>

      {!vm.reviewedAt && vm.pending.length > 0 ? (
        <div
          className="progress"
          role="progressbar"
          aria-valuenow={vm.answerKey.marked}
          aria-valuemin={0}
          aria-valuemax={vm.answerKey.total}
          aria-label="Progresso do gabarito"
        >
          <div style={{ width: `${pct}%` }} />
        </div>
      ) : null}

      <div className="section-head">
        <h2 className="section-title">
          Questões extraídas ({vm.pending.length})
        </h2>
        <span className="hint">
          {vm.answerKey.complete ? "Gabarito completo" : "Gabarito incompleto"}
        </span>
      </div>
      {vm.pending.length === 0 ? (
        <EmptyState
          icon="search"
          title="Nenhuma questão extraída"
          description="O processamento não encontrou questões neste PDF. Tente outro arquivo ou verifique a qualidade da digitalização."
        />
      ) : null}
      <div className="stack">
        {vm.pending.map((q, i) => {
          const severity = worstSeverity(q.alerts);
          return (
          <article
            className={`q-card${severity ? ` has-alert-${severity}` : ""}`}
            key={q.id}
            aria-labelledby={`q-title-${q.id}`}
          >
            <AlertChips alerts={q.alerts} />
            <p className="q-statement" id={`q-title-${q.id}`}>
              <strong>
                {q.detectedNumber != null ? `${q.detectedNumber}. ` : `Questão ${i + 1}. `}
              </strong>
              {q.statement}
            </p>
            <p className="q-meta">
              pág. {q.page} · {q.method}
              {q.correctLabel ? (
                <> · correta: <strong>{q.correctLabel}</strong></>
              ) : (
                <>
                  {" "}· <span className="badge badge-failed">sem gabarito</span>
                </>
              )}
            </p>
            <ul className="stack plain-list">
              {q.alternatives.map((a) => (
                <li
                  key={a.label}
                  className={`result-row${a.label === q.correctLabel ? " is-correct" : ""}`}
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
                <section className="q-section" aria-label="Gabarito">
                  <AnswerKeyForm
                    extractedId={q.id}
                    importId={vm.id}
                    alternatives={q.alternatives}
                    current={q.correctLabel}
                  />
                </section>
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
          <h2 className="section-title">
            Ignoradas — conteúdo não textual ({vm.ignored.length})
          </h2>
          <p className="meta">Não entram no banco oficial e não podem ser aprovadas.</p>
          <ul className="meta plain-list stack-section">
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
