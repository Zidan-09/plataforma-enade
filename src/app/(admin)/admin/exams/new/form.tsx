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
      <label>
        Título
        <input name="title" required maxLength={200} />
      </label>
      <label>
        Ano
        <input name="year" type="number" required min={1900} max={2100} />
      </label>
      <label>
        Curso
        <input name="course" required maxLength={200} />
      </label>
      <label>
        Área
        <input name="area" maxLength={200} />
      </label>
      <label>
        <input type="checkbox" name="showAnswerKey" />
        Divulgar gabarito após finalização
      </label>
      <label>
        <input type="checkbox" name="showPerformance" />
        Divulgar desempenho após finalização
      </label>
      <h2>Questões do import {importId} (só com gabarito)</h2>
      {questions.map((q) => (
        <label key={q.id}>
          <input type="checkbox" name="extractedIds" value={q.id} defaultChecked />
          {q.detectedNumber != null ? `${q.detectedNumber}. ` : ""}
          {q.statement} (correta: {q.correctLabel})
        </label>
      ))}
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button type="submit" disabled={pending}>
        Cadastrar prova (DRAFT)
      </button>
    </form>
  );
}
