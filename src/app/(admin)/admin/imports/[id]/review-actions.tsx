"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  deleteExtractedAction,
  finishReviewAction,
  processImportAction,
  type ReviewActionState,
} from "./actions";

const initialState: ReviewActionState = { error: null, ok: false };

function ActionForm({
  importId,
  action,
  label,
  confirm,
  danger,
}: {
  importId: string;
  action: (importId: string, prev: ReviewActionState) => Promise<ReviewActionState>;
  label: string;
  confirm?: string;
  danger?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action.bind(null, importId), initialState);
  return (
    <form
      action={formAction}
      onSubmit={
        confirm
          ? (e) => {
              if (!window.confirm(confirm)) e.preventDefault();
            }
          : undefined
      }
    >
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Concluído.</p> : null}
      <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} type="submit" disabled={pending}>
        {pending ? "Aguarde…" : label}
      </button>
    </form>
  );
}

export function ProcessButton({ importId }: { importId: string }) {
  return (
    <ActionForm
      importId={importId}
      action={processImportAction}
      label="Processar extração"
    />
  );
}

/**
 * RF05b: botão X por questão com modal de aviso (<dialog> nativo).
 * A confirmação exclui de forma irreversível; o revalidate remove o
 * cartão da lista.
 */
export function DeleteQuestionButton({
  extractedId,
  importId,
  questionLabel,
  statementExcerpt,
}: {
  extractedId: string;
  importId: string;
  questionLabel: string;
  statementExcerpt: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteExtractedAction.bind(null, extractedId, importId),
    initialState,
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (state.ok) dialogRef.current?.close();
  }, [state.ok]);

  return (
    <>
      <button
        className="btn btn-danger btn-sm q-delete"
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={`Excluir questão ${questionLabel}`}
        title="Excluir questão"
      >
        <span aria-hidden="true">✕</span>
      </button>
      <dialog ref={dialogRef} className="modal" aria-labelledby="delete-title">
        <form action={formAction}>
          <h2 id="delete-title">Excluir questão {questionLabel}?</h2>
          <p className="lead">{statementExcerpt}</p>
          <p>
            <strong>Esta ação não pode ser desfeita.</strong> A questão some
            da revisão e não entra na prova.
          </p>
          {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
          <div className="actions-row">
            <button
              className="btn btn-danger"
              type="submit"
              disabled={pending}
            >
              {pending ? "Excluindo…" : "Excluir definitivamente"}
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => dialogRef.current?.close()}
            >
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function FinishReviewButton({ importId }: { importId: string }) {
  return (
    <ActionForm
      importId={importId}
      action={finishReviewAction}
      label="Concluir revisão (expurga o PDF)"
      confirm="Concluir a revisão? O PDF temporário será descartado."
      danger
    />
  );
}
