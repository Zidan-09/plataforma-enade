"use client";

import { useActionState, useState } from "react";
import { updateExtractedAction, type ReviewActionState } from "./actions";

const initialState: ReviewActionState = { error: null, ok: false };

/** Rótulos aceitos pelo formulário (o select oferece A–E). */
const LABELS = ["A", "B", "C", "D", "E"] as const;

export type EditableRow = { label: string; content: string };

/**
 * RF05: correção manual por questão PENDING (número, enunciado e
 * alternativas, com inclusão e remoção).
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

  // Primeiro rótulo ainda não usado: evita duplicar letra após remover uma linha.
  const addRow = () => {
    setRows((prev) => {
      const used = new Set(prev.map((row) => row.label));
      const next = LABELS.find((label) => !used.has(label));
      return next ? [...prev, { label: next, content: "" }] : prev;
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const canAdd = rows.length < LABELS.length;

  return (
    <details className="q-section">
      <summary>Corrigir texto da questão</summary>
      <form action={formAction} className="stack">
        <label className="field" htmlFor={`number-${extractedId}`}>
          <span>Numeração</span>
          <input
            id={`number-${extractedId}`}
            name="number"
            type="number"
            min={1}
            defaultValue={initialNumber ?? ""}
          />
        </label>
        <label className="field" htmlFor={`statement-${extractedId}`}>
          <span className="field-required">Enunciado</span>
          <textarea
            id={`statement-${extractedId}`}
            name="statement"
            required
            maxLength={5000}
            defaultValue={initialStatement}
            rows={4}
          />
        </label>
        <fieldset className="field-group">
          <legend>Alternativas</legend>
          {rows.map((row, i) => (
            <div className="alt-edit-row" key={i}>
              <label className="field field-label-col" htmlFor={`label-${extractedId}-${i}`}>
                <span>Letra</span>
                <select
                  id={`label-${extractedId}-${i}`}
                  name="labels"
                  value={row.label}
                  onChange={(e) => setRow(i, { label: e.target.value })}
                >
                  {LABELS.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field field-content" htmlFor={`content-${extractedId}-${i}`}>
                <span>Texto da alternativa</span>
                <input
                  id={`content-${extractedId}-${i}`}
                  name="contents"
                  value={row.content}
                  onChange={(e) => setRow(i, { content: e.target.value })}
                  required
                  maxLength={2000}
                />
              </label>
              <button
                className="btn btn-ghost-danger btn-sm"
                type="button"
                onClick={() => removeRow(i)}
                disabled={rows.length <= 1}
                aria-label={`Remover alternativa ${row.label}`}
              >
                Remover
              </button>
            </div>
          ))}
          <div className="actions-row">
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={addRow}
              disabled={!canAdd}
            >
              Adicionar alternativa
            </button>
            {canAdd ? null : <span className="hint">Limite de {LABELS.length} alternativas.</span>}
          </div>
        </fieldset>
        {state.error ? (
          <p role="alert" className="alert form-feedback">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p role="status" className="status-ok form-feedback">
            Correção salva.
          </p>
        ) : null}
        <div className="form-actions">
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? (
              <>
                <span className="spinner" aria-hidden="true" /> Salvando…
              </>
            ) : (
              "Salvar correção"
            )}
          </button>
        </div>
      </form>
    </details>
  );
}
