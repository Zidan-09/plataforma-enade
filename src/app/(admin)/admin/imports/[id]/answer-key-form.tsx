"use client";

import { useActionState } from "react";
import { setAnswerKeyAction, type ReviewActionState } from "./actions";

const initialState: ReviewActionState = { error: null, ok: false };

/**
 * RF06: marcação da alternativa correta por questão PENDING.
 */
export function AnswerKeyForm({
  extractedId,
  importId,
  alternatives,
  current,
}: {
  extractedId: string;
  importId: string;
  alternatives: { label: string; content: string }[];
  current: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    setAnswerKeyAction.bind(null, extractedId, importId),
    initialState,
  );
  return (
    <form action={formAction} className={current ? undefined : "answer-key-pending"}>
      <fieldset className="field">
        <legend className="field-label">
          {current ? (
            <>Alternativa correta (atual: {current})</>
          ) : (
            <>
              <span className="badge badge-failed">Pendente</span> Escolha a alternativa
              correta e salve
            </>
          )}
        </legend>
        <div className="actions-row" role="radiogroup" aria-label="Alternativa correta">
          {alternatives.map((a) => (
            <label className="check-row" key={a.label}>
              <input
                type="radio"
                name="correctLabel"
                value={a.label}
                defaultChecked={a.label === current}
                required
              />
              {a.label}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Gabarito salvo.</p> : null}
      <button
        className={`btn ${current ? "btn-secondary btn-sm" : "btn-primary"}`}
        type="submit"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? (
          <>
            <span className="spinner" aria-hidden="true" /> Salvando…
          </>
        ) : (
          "Salvar gabarito"
        )}
      </button>
    </form>
  );
}
