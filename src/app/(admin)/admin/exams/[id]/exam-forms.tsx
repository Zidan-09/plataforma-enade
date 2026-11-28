"use client";

import { useActionState } from "react";
import {
  publishExamAction,
  returnExamAction,
  submitExamAction,
  unpublishExamAction,
  updateExamAction,
  type ExamActionState,
} from "../actions";

const initialState: ExamActionState = { error: null, ok: false };

function StatusButton({
  examId,
  action,
  label,
  confirm,
  danger,
}: {
  examId: string;
  action: (examId: string, prev: ExamActionState) => Promise<ExamActionState>;
  label: string;
  confirm?: string;
  danger?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action.bind(null, examId), initialState);
  return (
    <form
      action={formAction}
      onSubmit={
        confirm
          ? (e) => {
              if (!window.confirm(confirm)) e.preventDefault();
            }
          : undefined
      }
    >
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Concluído.</p> : null}
      <button className={`btn btn-sm ${danger ? "btn-danger" : "btn-primary"}`} type="submit" disabled={pending}>
        {label}
      </button>
    </form>
  );
}

export function ExamStatusButtons({ examId, status }: { examId: string; status: string }) {
  return (
    <>
      {status === "DRAFT" ? (
        <StatusButton examId={examId} action={submitExamAction} label="Enviar para revisão" />
      ) : null}
      {status === "REVIEW" ? (
        <>
          <StatusButton examId={examId} action={publishExamAction} label="Publicar prova" />
          <StatusButton examId={examId} action={returnExamAction} label="Devolver para rascunho" />
        </>
      ) : null}
      {status === "PUBLISHED" ? (
        <StatusButton
          examId={examId}
          action={unpublishExamAction}
          label="Retirar de disponibilidade"
          confirm="Retirar a prova de disponibilidade?"
          danger
        />
      ) : null}
    </>
  );
}

export function ExamMetadataForm({
  examId,
  exam,
  editable,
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
  editable: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateExamAction.bind(null, examId),
    initialState,
  );
  if (!editable) return null;
  return (
    <form action={formAction}>
      <label className="field">
        <span>Título</span>
        <input name="title" defaultValue={exam.title} required maxLength={200} />
      </label>
      <label className="field">
        <span>Ano</span>
        <input name="year" type="number" defaultValue={exam.year} required min={1900} max={2100} />
      </label>
      <label className="field">
        <span>Curso</span>
        <input name="course" defaultValue={exam.course} required maxLength={200} />
      </label>
      <label className="field">
        <span>Área</span>
        <input name="area" defaultValue={exam.area ?? ""} maxLength={200} />
      </label>
      <label className="check-row">
        <input type="checkbox" name="showAnswerKey" defaultChecked={exam.showAnswerKeyAfterSubmission} />
        Divulgar gabarito após finalização
      </label>
      <label className="check-row">
        <input type="checkbox" name="showPerformance" defaultChecked={exam.showPerformanceAfterSubmission} />
        Divulgar desempenho após finalização
      </label>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Salvo.</p> : null}
      <button className="btn btn-secondary" type="submit" disabled={pending}>
        Salvar metadados
      </button>
    </form>
  );
}
