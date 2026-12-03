"use client";

import { useActionState } from "react";
import { ActionForm, ConfirmAction } from "../../../../_components/action-controls";
import { DisclosureOptions } from "../../../../_components/disclosure-options";
import {
  publishExamAction,
  returnExamAction,
  submitExamAction,
  unpublishExamAction,
  updateExamAction,
  type ExamActionState,
} from "../actions";

const initialState: ExamActionState = { error: null, ok: false };

/**
 * Transições de status. Publicar é a ação principal de REVIEW; devolver
 * para rascunho é secundária. Retirar de disponibilidade exige confirmação.
 */
export function ExamStatusButtons({ examId, status }: { examId: string; status: string }) {
  return (
    <>
      {status === "DRAFT" ? (
        <ActionForm
          action={submitExamAction.bind(null, examId)}
          label="Enviar para revisão"
          size="md"
          tone="primary"
        />
      ) : null}
      {status === "REVIEW" ? (
        <>
          <ActionForm
            action={publishExamAction.bind(null, examId)}
            label="Publicar prova"
            pendingLabel="Publicando…"
            successMessage="Prova publicada."
            tone="primary"
          />
          <ActionForm
            action={returnExamAction.bind(null, examId)}
            label="Devolver para rascunho"
            tone="secondary"
          />
        </>
      ) : null}
      {status === "PUBLISHED" ? (
        <ConfirmAction
          action={unpublishExamAction.bind(null, examId)}
          trigger="Retirar de disponibilidade"
          triggerClassName="btn btn-ghost-danger"
          title="Retirar a prova de disponibilidade?"
          description={
            <p>
              Os alunos deixam de ver esta prova nas listagens e não poderão iniciá-la.
              Para editar o conteúdo, a prova precisará voltar para rascunho.
            </p>
          }
          confirmLabel="Retirar prova"
        />
      ) : null}
    </>
  );
}

/**
 * Metadados de prova em rascunho ou revisão. Prova publicada não usa este
 * formulário: exibe um resumo somente leitura (ver página de detalhe).
 */
export function ExamMetadataForm({
  examId,
  exam,
}: {
  examId: string;
  exam: {
    title: string;
    year: number;
    course: string;
    area: string | null;
    showAnswerKeyAfterSubmission: boolean;
    showPerformanceAfterSubmission: boolean;
  };
}) {
  const [state, formAction, pending] = useActionState(
    updateExamAction.bind(null, examId),
    initialState,
  );
  return (
    <form action={formAction}>
      <label className="field" htmlFor="meta-title">
        <span className="field-required">Título</span>
        <input id="meta-title" name="title" type="text" defaultValue={exam.title} required maxLength={200} />
      </label>
      <label className="field" htmlFor="meta-year">
        <span className="field-required">Ano</span>
        <input id="meta-year" name="year" type="number" defaultValue={exam.year} required min={1900} max={2100} />
      </label>
      <label className="field" htmlFor="meta-course">
        <span className="field-required">Curso</span>
        <input id="meta-course" name="course" type="text" defaultValue={exam.course} required maxLength={200} />
      </label>
      <label className="field" htmlFor="meta-area">
        <span>Área</span>
        <input id="meta-area" name="area" type="text" defaultValue={exam.area ?? ""} maxLength={200} />
      </label>
      <DisclosureOptions
        defaultShowAnswerKey={exam.showAnswerKeyAfterSubmission}
        defaultShowPerformance={exam.showPerformanceAfterSubmission}
      />
      {state.error ? (
        <p role="alert" className="alert form-feedback">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="status-ok form-feedback">
          Metadados salvos.
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-secondary" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Salvando…
            </>
          ) : (
            "Salvar metadados"
          )}
        </button>
      </div>
    </form>
  );
}
