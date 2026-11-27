"use client";

import { useActionState, useEffect, useRef } from "react";
import { deleteImportAction, type DeleteImportState } from "./actions";

const initialState: DeleteImportState = { error: null, ok: false };

/**
 * Botão X por importação com modal de aviso (<dialog> nativo).
 * Irreversível: apaga intermediário (cascade) e libera o hash.
 */
export function DeleteImportButton({
  importId,
  fileName,
}: {
  importId: string;
  fileName: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteImportAction.bind(null, importId),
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
        aria-label={`Excluir importação ${fileName}`}
        title="Excluir importação"
      >
        <span aria-hidden="true">✕</span>
      </button>
      <dialog ref={dialogRef} className="modal" aria-labelledby="delete-import-title">
        <form action={formAction}>
          <h2 id="delete-import-title">Excluir importação?</h2>
          <p className="lead">{fileName}</p>
          <p>
            <strong>Esta ação não pode ser desfeita.</strong> As questões
            extraídas somem da revisão; provas já criadas não são afetadas
            e o mesmo PDF poderá ser enviado de novo.
          </p>
          {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
          <div className="actions-row">
            <button className="btn btn-danger" type="submit" disabled={pending}>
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
