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
      <div className="stack" role="radiogroup" aria-label="Alternativas">
        {alternatives.map((a) => (
          <label className="alt-option" key={a.id}>
            <input
              type="radio"
              name="alternativeId"
              value={a.id}
              defaultChecked={a.id === selected}
              required
            />
            <span>
              <span className="alt-label">{a.label})</span> {a.content}
            </span>
          </label>
        ))}
      </div>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar e avançar"}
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
    <section className="card" aria-label="Finalizar prova">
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
        {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
        <div className="actions-row">
          <button className="btn btn-danger" type="submit" disabled={pending || !complete}>
            {pending ? "Finalizando…" : `Finalizar prova (${answered}/${total})`}
          </button>
          {!complete ? (
            <span className="hint">Faltam {total - answered} respostas.</span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
