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
}: {
  examId: string;
  action: (examId: string, prev: ExamActionState) => Promise<ExamActionState>;
  label: string;
  confirm?: string;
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
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.ok ? <p role="status">Concluído.</p> : null}
      <button type="submit" disabled={pending}>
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
          <StatusButton examId={examId} action={returnExamAction} label="Devolver para DRAFT" />
        </>
      ) : null}
      {status === "PUBLISHED" ? (
        <StatusButton
          examId={examId}
          action={unpublishExamAction}
          label="Retirar de disponibilidade"
          confirm="Retirar a prova de disponibilidade?"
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
      <label>
        Título
        <input name="title" defaultValue={exam.title} required maxLength={200} />
      </label>
      <label>
        Ano
        <input name="year" type="number" defaultValue={exam.year} required min={1900} max={2100} />
      </label>
      <label>
        Curso
        <input name="course" defaultValue={exam.course} required maxLength={200} />
      </label>
      <label>
        Área
        <input name="area" defaultValue={exam.area ?? ""} maxLength={200} />
      </label>
      <label>
        <input type="checkbox" name="showAnswerKey" defaultChecked={exam.showAnswerKeyAfterSubmission} />
        Divulgar gabarito após finalização
      </label>
      <label>
        <input type="checkbox" name="showPerformance" defaultChecked={exam.showPerformanceAfterSubmission} />
        Divulgar desempenho após finalização
      </label>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.ok ? <p role="status">Salvo.</p> : null}
      <button type="submit" disabled={pending}>
        Salvar metadados
      </button>
    </form>
  );
}
