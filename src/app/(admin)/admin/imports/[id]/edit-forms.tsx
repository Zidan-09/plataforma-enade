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
    <details>
      <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 14 }}>Corrigir texto da questão</summary>
      <form action={formAction} style={{ marginTop: 12 }}>
        <label className="field">
          <span>Numeração</span>
          <input name="number" type="number" min={1} defaultValue={initialNumber ?? ""} />
        </label>
        <label className="field">
          <span>Enunciado</span>
          <textarea name="statement" required maxLength={5000} defaultValue={initialStatement} rows={4} />
        </label>
        {rows.map((row, i) => (
          <fieldset className="card" key={i} style={{ marginBottom: 10 }}>
            <div className="actions-row">
              <label className="field" style={{ marginBottom: 0, minWidth: 90 }}>
                <span>Rótulo</span>
                <select name="labels" value={row.label} onChange={(e) => setRow(i, { label: e.target.value })}>
                  {["A", "B", "C", "D", "E"].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ marginBottom: 0, flex: 1 }}>
                <span>Conteúdo</span>
                <input
                  name="contents"
                  value={row.content}
                  onChange={(e) => setRow(i, { content: e.target.value })}
                  required
                  maxLength={2000}
                />
              </label>
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => removeRow(i)} disabled={rows.length <= 1}>
                Excluir
              </button>
            </div>
          </fieldset>
        ))}
        <div className="actions-row">
          <button className="btn btn-secondary btn-sm" type="button" onClick={addRow} disabled={rows.length >= 10}>
            Incluir alternativa
          </button>
        </div>
        {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
        {state.ok ? <p role="status" className="status-ok">Salvo.</p> : null}
        <button className="btn btn-secondary btn-sm" type="submit" disabled={pending}>
          Salvar correção
        </button>
      </form>
    </details>
  );
}
