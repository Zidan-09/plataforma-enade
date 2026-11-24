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
    <form action={formAction}>
      <fieldset>
        <legend>Alternativa correta{current ? ` (atual: ${current})` : ""}</legend>
        {alternatives.map((a) => (
          <label key={a.label}>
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
      </fieldset>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.ok ? <p role="status">Gabarito salvo.</p> : null}
      <button type="submit" disabled={pending}>
        Salvar gabarito
      </button>
    </form>
  );
}
