"use client";

import { useActionState, useEffect, useRef } from "react";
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
    <form action={formAction}>
      <h2>Cadastrar aluno</h2>
      <label className="field">
        <span>Nome</span>
        <input name="name" required minLength={2} maxLength={100} autoComplete="off" />
      </label>
      <label className="field">
        <span>E-mail</span>
        <input name="email" type="email" required autoComplete="off" />
      </label>
      <label className="field">
        <span>Senha inicial (mín. 8 caracteres)</span>
        <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
      </label>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Aluno cadastrado.</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Cadastrando…" : "Cadastrar aluno"}
      </button>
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
      <label className="field">
        <span>Nome</span>
        <input name="name" required minLength={2} maxLength={100} defaultValue={initialName} autoComplete="off" />
      </label>
      <label className="field">
        <span>Nova senha (em branco mantém a atual)</span>
        <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" />
      </label>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      {state.ok ? <p role="status" className="status-ok">Salvo.</p> : null}
      <button className="btn btn-secondary" type="submit" disabled={pending}>
        Salvar alterações
      </button>
    </form>
  );
}

export function ToggleActiveButton({
  studentId,
  active,
  name,
}: {
  studentId: string;
  active: boolean;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(
    setStudentActiveAction.bind(null, studentId, !active),
    initialState,
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (state.ok) dialogRef.current?.close();
  }, [state.ok]);

  return (
    <>
      <button
        className={`btn btn-sm q-delete ${active ? "btn-secondary" : "btn-primary"}`}
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label={`${active ? "Desativar" : "Ativar"} aluno ${name}`}
        title={active ? "Desativar aluno" : "Ativar aluno"}
      >
        {active ? "Desativar" : "Ativar"}
      </button>
      <dialog ref={dialogRef} className="modal" aria-labelledby="toggle-student-title">
        <form action={formAction}>
          <h2 id="toggle-student-title">
            {active ? "Desativar" : "Ativar"} {name}?
          </h2>
          {active ? (
            <p>
              O aluno <strong>perde o acesso imediatamente</strong> (sessões
              revogadas; novo login negado). Tentativas e histórico são
              preservados.
            </p>
          ) : (
            <p>O aluno volta a poder entrar na plataforma.</p>
          )}
          {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
          <div className="actions-row">
            <button className={`btn ${active ? "btn-danger" : "btn-primary"}`} type="submit" disabled={pending}>
              {pending ? "Aguarde…" : active ? "Desativar" : "Ativar"}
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
