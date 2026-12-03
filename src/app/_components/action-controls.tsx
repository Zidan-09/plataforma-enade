"use client";

import { useActionState, useEffect, useId, useRef, type ReactNode } from "react";

/** Contrato comum das Server Actions de ação simples (sem dados de formulário). */
export type ActionState = { error: string | null; ok: boolean };

const INITIAL: ActionState = { error: null, ok: false };

type Tone = "primary" | "secondary" | "danger";

const TONE_CLASS: Record<Tone, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
};

function Pending({ label }: { label: string }) {
  return (
    <>
      <span className="spinner" aria-hidden="true" /> {label}
    </>
  );
}

/**
 * Botão que dispara uma Server Action, com estado pendente e feedback
 * de sucesso/erro logo abaixo do botão.
 */
export function ActionForm({
  action,
  label,
  pendingLabel = "Aguarde…",
  successMessage = "Concluído.",
  tone = "primary",
  size = "md",
}: {
  action: (prev: ActionState) => Promise<ActionState>;
  label: string;
  pendingLabel?: string;
  successMessage?: string;
  tone?: Tone;
  size?: "md" | "sm";
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL);
  return (
    <form action={formAction} className="action-form">
      <button
        className={`btn ${TONE_CLASS[tone]}${size === "sm" ? " btn-sm" : ""}`}
        type="submit"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? <Pending label={pendingLabel} /> : label}
      </button>
      {state.error ? (
        <p role="alert" className="alert form-feedback">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="status-ok form-feedback">
          {successMessage}
        </p>
      ) : null}
    </form>
  );
}

/**
 * Ação que exige confirmação em <dialog> nativo. O foco inicial vai para
 * "Cancelar" para que Enter não execute a ação destrutiva por engano.
 * Fecha automaticamente quando a action retorna ok.
 */
export function ConfirmAction({
  action,
  trigger,
  triggerClassName,
  triggerAriaLabel,
  title,
  description,
  confirmLabel,
  pendingLabel = "Aguarde…",
  tone = "danger",
  disabled = false,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  trigger: ReactNode;
  triggerClassName: string;
  triggerAriaLabel?: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  tone?: "danger" | "primary";
  disabled?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [state, formAction, pending] = useActionState(action, INITIAL);

  useEffect(() => {
    if (state.ok) dialogRef.current?.close();
  }, [state.ok]);

  const open = () => {
    dialogRef.current?.showModal();
    cancelRef.current?.focus();
  };

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={open}
        disabled={disabled}
        aria-label={triggerAriaLabel}
      >
        {trigger}
      </button>
      <dialog ref={dialogRef} className="modal" aria-labelledby={titleId}>
        <form action={formAction}>
          <h2 id={titleId}>{title}</h2>
          <div className="modal-copy">{description}</div>
          {state.error ? (
            <p role="alert" className="alert form-feedback">
              {state.error}
            </p>
          ) : null}
          <div className="modal-actions">
            <button
              ref={cancelRef}
              className="btn btn-secondary"
              type="button"
              onClick={() => dialogRef.current?.close()}
              disabled={pending}
            >
              Cancelar
            </button>
            <button
              className={`btn ${TONE_CLASS[tone]}`}
              type="submit"
              disabled={pending}
              aria-busy={pending}
            >
              {pending ? <Pending label={pendingLabel} /> : confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
