"use client";

import { ConfirmAction } from "../../../_components/action-controls";
import { deleteImportAction } from "./actions";

/**
 * Exclusão de importação com confirmação. Irreversível: remove as questões
 * extraídas em cascata e libera o hash do PDF para reenvio.
 */
export function DeleteImportButton({
  importId,
  fileName,
}: {
  importId: string;
  fileName: string;
}) {
  return (
    <ConfirmAction
      action={deleteImportAction.bind(null, importId)}
      trigger="Excluir"
      triggerClassName="btn btn-ghost-danger btn-sm"
      triggerAriaLabel={`Excluir importação ${fileName}`}
      title="Excluir importação?"
      description={
        <>
          <p>
            <strong>{fileName}</strong>
          </p>
          <p>
            <strong>Esta ação não pode ser desfeita.</strong> As questões extraídas
            somem da revisão; provas já criadas não são afetadas e o mesmo PDF
            poderá ser enviado de novo.
          </p>
        </>
      }
      confirmLabel="Excluir definitivamente"
    />
  );
}
