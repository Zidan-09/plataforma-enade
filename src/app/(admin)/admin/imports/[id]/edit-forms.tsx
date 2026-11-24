"use client";

import { useActionState, useState } from "react";
import {
  updateExtractedAction,
  type ReviewActionState,
} from "./actions";

const initialState: ReviewActionState = { error: null, ok: false };

export type EditableRow = { label: string; content: string };

/**
 * RF05: form de correção manual por questão PENDING (número,
 * enunciado e alternativas com inclusão/exclusão).
 */
export function EditExtractedForm({
  extractedId,
  importId,
  initialNumber,
  initialStatement,
  initialAlternatives,
}: {
  extractedId: string;
  importId: string;
  initialNumber: number | null;
  initialStatement: string;
  initialAlternatives: EditableRow[];
}) {
  const [state, formAction, pending] = useActionState(
    updateExtractedAction.bind(null, extractedId, importId),
    initialState,
  );
  const [rows, setRows] = useState<EditableRow[]>(
    initialAlternatives.length > 0 ? initialAlternatives : [{ label: "A", content: "" }],
  );

  const setRow = (index: number, patch: Partial<EditableRow>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };
  const addRow = () => {
    if (rows.length >= 10) return;
    const nextLabel = String.fromCharCode(65 + rows.length);
    setRows((prev) => [...prev, { label: nextLabel, content: "" }]);
  };
  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <form action={formAction}>
      <label>
        Numeração
        <input name="number" type="number" min={1} defaultValue={initialNumber ?? ""} />
      </label>
      <label>
        Enunciado
        <textarea name="statement" required maxLength={5000} defaultValue={initialStatement} rows={4} />
      </label>
      {rows.map((row, i) => (
        <fieldset key={i}>
          <label>
            Rótulo
            <select name="labels" value={row.label} onChange={(e) => setRow(i, { label: e.target.value })}>
              {["A", "B", "C", "D", "E"].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Conteúdo
            <input
              name="contents"
              value={row.content}
              onChange={(e) => setRow(i, { content: e.target.value })}
              required
              maxLength={2000}
            />
          </label>
          <button type="button" onClick={() => removeRow(i)} disabled={rows.length <= 1}>
            Excluir alternativa
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={addRow} disabled={rows.length >= 10}>
        Incluir alternativa
      </button>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.ok ? <p role="status">Salvo.</p> : null}
      <button type="submit" disabled={pending}>
        Salvar correção
      </button>
    </form>
  );
}
