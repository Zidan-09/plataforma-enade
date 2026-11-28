"use client";

import { useActionState } from "react";
import { createExamAction, type ExamActionState } from "../actions";

const initialState: ExamActionState = { error: null, ok: false };

export function CreateExamForm({
  importId,
  questions,
}: {
  importId: string;
  questions: {
    id: string;
    detectedNumber: number | null;
    statement: string;
    correctLabel: string | null;
  }[];
}) {
  const [state, formAction, pending] = useActionState(createExamAction, initialState);
  return (
    <form action={formAction}>
      <label className="field">
        <span>Título</span>
        <input name="title" required maxLength={200} />
      </label>
      <label className="field">
        <span>Ano</span>
        <input name="year" type="number" required min={1900} max={2100} />
      </label>
      <label className="field">
        <span>Curso</span>
        <input name="course" required maxLength={200} />
      </label>
      <label className="field">
        <span>Área</span>
        <input name="area" maxLength={200} />
      </label>
      <label className="check-row">
        <input type="checkbox" name="showAnswerKey" />
        Divulgar gabarito após finalização
      </label>
      <label className="check-row">
        <input type="checkbox" name="showPerformance" />
        Divulgar desempenho após finalização
      </label>
      <h2>Questões do import (só com gabarito)</h2>
      <p className="hint">Desmarque as questões que não devem entrar na prova.</p>
      {questions.map((q) => (
        <label className="check-row" key={q.id}>
          <input type="checkbox" name="extractedIds" value={q.id} defaultChecked />
          <span>
            {q.detectedNumber != null ? `${q.detectedNumber}. ` : ""}
            {q.statement} (correta: {q.correctLabel})
          </span>
        </label>
      ))}
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Cadastrando…" : `Cadastrar prova (rascunho) · ${questions.length} questões`}
      </button>
    </form>
  );
}
