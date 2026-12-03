"use client";

import { useActionState } from "react";
import { ConfirmAction } from "../../../_components/action-controls";
import {
  createStudentAction,
  setStudentActiveAction,
  updateStudentAction,
  type StudentActionState,
} from "./actions";

const initialState: StudentActionState = { error: null, ok: false };

export function CreateStudentForm() {
  const [state, formAction, pending] = useActionState(createStudentAction, initialState);
  return (
    <form action={formAction} aria-labelledby="create-student-title">
      <h2 className="section-title mb-14" id="create-student-title">
        Cadastrar aluno
      </h2>
      <label className="field" htmlFor="student-name">
        <span className="field-required">Nome</span>
        <input
          id="student-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={100}
          autoComplete="off"
          placeholder="Nome completo"
        />
      </label>
      <label className="field" htmlFor="student-email">
        <span className="field-required">E-mail</span>
        <input
          id="student-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="aluno@exemplo.edu.br"
        />
      </label>
      <label className="field" htmlFor="student-password">
        <span className="field-required">Senha inicial (mín. 8 caracteres)</span>
        <input
          id="student-password"
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          placeholder="Repasse ao aluno fora do sistema"
        />
      </label>
      {state.error ? (
        <p role="alert" className="alert form-feedback">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="status-ok form-feedback">
          Aluno cadastrado.
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Cadastrando…
            </>
          ) : (
            "Cadastrar aluno"
          )}
        </button>
      </div>
    </form>
  );
}

export function UpdateStudentForm({
  studentId,
  initialName,
}: {
  studentId: string;
  initialName: string;
}) {
  const [state, formAction, pending] = useActionState(
    updateStudentAction.bind(null, studentId),
    initialState,
  );
  return (
    <form action={formAction}>
      <label className="field" htmlFor="edit-student-name">
        <span className="field-required">Nome</span>
        <input
          id="edit-student-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={100}
          defaultValue={initialName}
          autoComplete="off"
        />
      </label>
      <label className="field" htmlFor="edit-student-password">
        <span>Nova senha</span>
        <input
          id="edit-student-password"
          name="password"
          type="password"
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          aria-describedby="edit-student-password-hint"
        />
        <span className="hint" id="edit-student-password-hint">
          Deixe em branco para manter a senha atual.
        </span>
      </label>
      {state.error ? (
        <p role="alert" className="alert form-feedback">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="status-ok form-feedback">
          Alterações salvas.
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Salvando…
            </>
          ) : (
            "Salvar alterações"
          )}
        </button>
      </div>
    </form>
  );
}

/**
 * Ativa ou desativa o acesso do aluno. Desativar revoga sessões e exige
 * confirmação; ativar é reversível e segue o mesmo fluxo para consistência.
 */
export function ToggleActiveButton({
  studentId,
  active,
  name,
}: {
  studentId: string;
  active: boolean;
  name: string;
}) {
  const verb = active ? "Desativar" : "Ativar";
  return (
    <ConfirmAction
      action={setStudentActiveAction.bind(null, studentId, !active)}
      trigger={verb}
      triggerClassName={`btn btn-sm ${active ? "btn-ghost-danger" : "btn-secondary"}`}
      triggerAriaLabel={`${verb} aluno ${name}`}
      title={`${verb} ${name}?`}
      description={
        active ? (
          <p>
            O aluno <strong>perde o acesso imediatamente</strong> (sessões revogadas;
            novo login negado). Tentativas e histórico são preservados.
          </p>
        ) : (
          <p>O aluno volta a poder entrar na plataforma.</p>
        )
      }
      confirmLabel={`${verb} aluno`}
      tone={active ? "danger" : "primary"}
    />
  );
}
