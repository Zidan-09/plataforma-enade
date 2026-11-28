"use client";

import { useActionState, useState } from "react";
import { createExamAction, type ExamActionState } from "../actions";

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
      {visibleGroups.map((g) => (
        <section key={g.importId} aria-label={`Questões de ${g.fileName}`}>
          <h2>
            {g.fileName} ({g.questions.length} com gabarito)
          </h2>
          <p className="hint">
            Clique no ✕ para tirar uma questão da prova. Recarregar a página desfaz.
          </p>
          <div className="stack">
            {g.questions.map((q, i) => (
              <article className="q-card" key={q.id}>
                <input type="hidden" name="extractedIds" value={q.id} />
                <button
                  className="btn btn-danger btn-sm q-delete"
                  type="button"
                  onClick={() =>
                    setRemovedIds((prev) => new Set(prev).add(q.id))
                  }
                  aria-label={`Tirar questão ${q.detectedNumber ?? i + 1} da prova`}
                  title="Tirar da prova"
                >
                  <span aria-hidden="true">✕</span>
                </button>
                <p className="q-statement">
                  <strong>
                    {q.detectedNumber != null ? `${q.detectedNumber}. ` : `Questão ${i + 1}. `}
                  </strong>
                  {q.statement}
                </p>
                <ul className="stack" style={{ listStyle: "none" }}>
                  {q.alternatives.map((a) => (
                    <li
                      key={a.label}
                      className="result-row"
                      style={
                        a.label === q.correctLabel
                          ? { background: "var(--green-soft)", borderColor: "#bbf7d0" }
                          : undefined
                      }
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
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending || visibleCount === 0}>
        {pending ? "Cadastrando…" : `Cadastrar prova (rascunho) · ${visibleCount} questões`}
      </button>
    </form>
  );
}
