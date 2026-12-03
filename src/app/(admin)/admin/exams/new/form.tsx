"use client";

import { useActionState, useState } from "react";
import { createExamAction, type ExamActionState } from "../actions";
import { DisclosureOptions } from "../../../../_components/disclosure-options";
import { Icon } from "../../../../_components/icons";

const initialState: ExamActionState = { error: null, ok: false };

type Question = {
  id: string;
  detectedNumber: number | null;
  statement: string;
  correctLabel: string | null;
  alternatives: { label: string; content: string }[];
};

export function CreateExamForm({
  groups,
}: {
  groups: {
    importId: string;
    fileName: string;
    questions: Question[];
  }[];
}) {
  const [state, formAction, pending] = useActionState(createExamAction, initialState);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(new Set());
  const visibleGroups = groups
    .map((g) => ({
      ...g,
      questions: g.questions.filter((q) => !removedIds.has(q.id)),
    }))
    .filter((g) => g.questions.length > 0);
  const visibleCount = visibleGroups.reduce((n, g) => n + g.questions.length, 0);

  return (
    <form action={formAction} aria-label="Cadastrar nova prova">
      <div className="stat-row mb-14" role="status">
        <div className="stat">
          <span className="stat-value">{visibleCount}</span>
          <span className="stat-label">questões selecionadas</span>
        </div>
        <div className="stat">
          <span className="stat-value">{visibleGroups.length}</span>
          <span className="stat-label">imports de origem</span>
        </div>
      </div>
      <label className="field" htmlFor="exam-title">
        <span className="field-required">Título</span>
        <input id="exam-title" name="title" type="text" required maxLength={200} placeholder="Ex.: ENADE 2023 — Sistemas de Informação" />
      </label>
      <label className="field" htmlFor="exam-year">
        <span className="field-required">Ano</span>
        <input id="exam-year" name="year" type="number" required min={1900} max={2100} placeholder="2023" />
      </label>
      <label className="field" htmlFor="exam-course">
        <span className="field-required">Curso</span>
        <input id="exam-course" name="course" type="text" required maxLength={200} placeholder="Ex.: Sistemas de Informação" />
      </label>
      <label className="field" htmlFor="exam-area">
        <span>Área</span>
        <input id="exam-area" name="area" type="text" maxLength={200} placeholder="Opcional" />
      </label>
      <DisclosureOptions />
      {visibleGroups.map((g) => (
        <section key={g.importId} aria-labelledby={`group-${g.importId}`} className="stack-section">
          <div className="section-head mb-14">
            <h2 className="section-title" id={`group-${g.importId}`}>
              {g.fileName} ({g.questions.length} com gabarito)
            </h2>
          </div>
          <p className="hint mb-14">
            Use o ✕ para tirar uma questão da prova. Recarregar a página desfaz a mudança.
          </p>
          <div className="stack">
            {g.questions.map((q, i) => (
              <article className="q-card" key={q.id}>
                <input type="hidden" name="extractedIds" value={q.id} />
                <button
                  className="btn btn-ghost-danger btn-icon q-delete"
                  type="button"
                  onClick={() =>
                    setRemovedIds((prev) => new Set(prev).add(q.id))
                  }
                  aria-label={`Tirar questão ${q.detectedNumber ?? i + 1} da prova`}
                  title="Tirar da prova"
                >
                  <Icon name="x" size={16} />
                </button>
                <p className="q-statement">
                  <strong>
                    {q.detectedNumber != null ? `${q.detectedNumber}. ` : `Questão ${i + 1}. `}
                  </strong>
                  {q.statement}
                </p>
                <ul className="stack plain-list">
                  {q.alternatives.map((a) => (
                    <li
                      key={a.label}
                      className={`result-row${a.label === q.correctLabel ? " is-correct" : ""}`}
                    >
                      <strong>{a.label})</strong> {a.content}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      ))}
      {visibleCount === 0 ? (
        <p role="alert" className="alert">
          Todas as questões foram tiradas. Volte e escolha imports com questões para montar a prova.
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="alert">
          {state.error}
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={pending || visibleCount === 0} aria-busy={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Cadastrando…
            </>
          ) : (
            `Cadastrar prova (rascunho) · ${visibleCount} ${visibleCount === 1 ? "questão" : "questões"}`
          )}
        </button>
        <span className="hint">A prova fica em rascunho até ser enviada para revisão e publicada.</span>
      </div>
    </form>
  );
}
