"use client";

import { ActionForm, ConfirmAction } from "../../../../_components/action-controls";
import { Icon } from "../../../../_components/icons";
import { deleteExtractedAction, finishReviewAction, processImportAction } from "./actions";

export function ProcessButton({ importId }: { importId: string }) {
  return (
    <ActionForm
      action={processImportAction.bind(null, importId)}
      label="Processar extração"
      pendingLabel="Processando…"
      successMessage="Extração concluída."
    />
  );
}

/**
 * RF05b: exclusão de questão extraída, com confirmação. Irreversível;
 * a questão sai da revisão e não entra em provas.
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
  return (
    <ConfirmAction
      action={deleteExtractedAction.bind(null, extractedId, importId)}
      trigger={<Icon name="x" size={16} />}
      triggerClassName="btn btn-ghost-danger btn-icon q-delete"
      triggerAriaLabel={`Excluir questão ${questionLabel}`}
      title={`Excluir questão ${questionLabel}?`}
      description={
        <>
          <p>{statementExcerpt}</p>
          <p>
            <strong>Esta ação não pode ser desfeita.</strong> A questão some da
            revisão e não entra na prova.
          </p>
        </>
      }
      confirmLabel="Excluir definitivamente"
    />
  );
}

/**
 * Conclui a revisão e descarta o PDF temporário (ação com efeito
 * irreversível sobre o arquivo, por isso exige confirmação).
 */
export function FinishReviewButton({ importId }: { importId: string }) {
  return (
    <ConfirmAction
      action={finishReviewAction.bind(null, importId)}
      trigger="Concluir revisão"
      triggerClassName="btn btn-primary"
      title="Concluir a revisão?"
      description={
        <p>
          O PDF temporário será descartado. As questões revisadas passam a poder
          compor provas.
        </p>
      }
      confirmLabel="Concluir revisão"
    />
  );
}
