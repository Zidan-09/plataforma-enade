"use client";

import { useActionState } from "react";
import {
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
