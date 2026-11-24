"use client";

import { useActionState } from "react";
import {
  saveAnswerAction,
  submitAttemptAction,
  type AnswerActionState,
} from "./actions";

const initialState: AnswerActionState = { error: null, ok: false };

export function AnswerForm({
  attemptId,
  examQuestionId,
  examId,
  nextPosition,
  alternatives,
  selected,
}: {
  attemptId: string;
  examQuestionId: string;
  examId: string;
  nextPosition: number;
  alternatives: { id: string; label: string; content: string }[];
  selected: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    saveAnswerAction.bind(null, attemptId, examQuestionId, examId, nextPosition),
    initialState,
  );
  return (
    <form action={formAction}>
      {alternatives.map((a) => (
        <label key={a.id}>
          <input
            type="radio"
            name="alternativeId"
            value={a.id}
            defaultChecked={a.id === selected}
            required
          />
          {a.label}) {a.content}
        </label>
      ))}
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button type="submit" disabled={pending}>
        Salvar e avançar
      </button>
    </form>
  );
}

export function SubmitButton({
  attemptId,
  examId,
  answered,
  total,
}: {
  attemptId: string;
  examId: string;
  answered: number;
  total: number;
}) {
  const [state, formAction, pending] = useActionState(
    submitAttemptAction.bind(null, attemptId, examId),
    initialState,
  );
  const complete = answered >= total;
  return (
    <form
      action={formAction}
      onSubmit={
        complete
          ? (e) => {
              if (!window.confirm("Finalizar a prova? Não será possível alterar.")) {
                e.preventDefault();
              }
            }
          : undefined
      }
    >
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button type="submit" disabled={pending || !complete}>
        Finalizar prova ({answered}/{total})
      </button>
      {!complete ? <p>Faltam {total - answered} respostas.</p> : null}
    </form>
  );
}
