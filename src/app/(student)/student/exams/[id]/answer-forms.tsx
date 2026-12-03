"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ConfirmAction } from "../../../../_components/action-controls";
import { Icon } from "../../../../_components/icons";
import {
  saveAnswerAction,
  submitAttemptAction,
  type AnswerActionState,
} from "./actions";

const initialState: AnswerActionState = { error: null, ok: false };

/**
 * Alternativas da questão. Salvar acontece no servidor ao confirmar; a
 * navegação "Anterior" não salva, por isso o aviso de alteração pendente.
 */
export function AnswerForm({
  attemptId,
  examQuestionId,
  examId,
  nextPosition,
  previousPosition,
  alternatives,
  selected,
}: {
  attemptId: string;
  examQuestionId: string;
  examId: string;
  /** 0 indica a última questão (volta ao resumo). */
  nextPosition: number;
  /** 0 indica a primeira questão. */
  previousPosition: number;
  alternatives: { id: string; label: string; content: string }[];
  selected: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    saveAnswerAction.bind(null, attemptId, examQuestionId, examId, nextPosition),
    initialState,
  );
  const [choice, setChoice] = useState<string | null>(selected);
  const changed = choice !== selected;
  const isLast = nextPosition === 0;

  return (
    <form action={formAction}>
      <fieldset className="answer-fieldset">
        <legend className="answer-legend">Escolha uma alternativa</legend>
        <div className="stack">
          {alternatives.map((a) => (
            <label className="alt-option" key={a.id}>
              <input
                type="radio"
                name="alternativeId"
                value={a.id}
                checked={choice === a.id}
                onChange={() => setChoice(a.id)}
                required
              />
              <span>
                <span className="alt-label">{a.label})</span> {a.content}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error ? (
        <p role="alert" className="alert form-feedback answer-feedback">
          {state.error}
        </p>
      ) : null}
      <div className="answer-footer">
        <p className={`answer-hint${changed ? " is-warning" : ""}`} aria-live="polite">
          {changed
            ? "Resposta alterada: salve antes de mudar de questão."
            : "A resposta é salva no servidor ao confirmar."}
        </p>
        <div className="actions-row">
          {previousPosition > 0 ? (
            <Link className="btn btn-secondary" href={`/student/exams/${examId}/q/${previousPosition}`}>
              <Icon name="arrowLeft" size={16} /> Anterior
            </Link>
          ) : null}
          <button className="btn btn-primary" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? (
              <>
                <span className="spinner" aria-hidden="true" /> Salvando…
              </>
            ) : isLast ? (
              "Salvar e ver resumo"
            ) : (
              <>
                Salvar e avançar <Icon name="arrowRight" size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}

/**
 * Entrega da prova. Exige todas as respostas e confirmação; a entrega é
 * definitiva. A validação final acontece no servidor.
 */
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
  const complete = answered >= total;
  return (
    <section className="card exam-finish" aria-labelledby="finish-title">
      <div className="section-head">
        <h2 className="section-title" id="finish-title">
          Finalizar prova
        </h2>
        <span className="hint">
          {complete
            ? "Todas as questões respondidas."
            : `Faltam ${total - answered} de ${total} respostas.`}
        </span>
      </div>
      <div className="actions-row">
        <ConfirmAction
          action={submitAttemptAction.bind(null, attemptId, examId)}
          trigger={`Finalizar prova (${answered}/${total})`}
          triggerClassName="btn btn-danger"
          disabled={!complete}
          title="Finalizar a prova?"
          description={
            <p>
              Após a entrega, as respostas não poderão ser alteradas. A entrega é
              definitiva e registra sua nota.
            </p>
          }
          confirmLabel="Entregar prova"
        />
        <span className="hint">
          {complete
            ? "Revise suas respostas antes de entregar."
            : "Responda todas as questões para liberar a entrega."}
        </span>
      </div>
    </section>
  );
}
