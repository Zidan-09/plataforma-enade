"use client";

import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={formAction} aria-label="Entrar na plataforma">
      <label className="field" htmlFor="email">
        <span className="field-required">E-mail</span>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          autoFocus
          placeholder="voce@exemplo.edu.br"
        />
      </label>
      <label className="field" htmlFor="password">
        <span className="field-required">Senha</span>
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          required
          minLength={8}
          autoComplete="current-password"
          placeholder="Mínimo de 8 caracteres"
        />
      </label>
      <label className="check-row mb-14">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(e) => setShowPassword(e.target.checked)}
        />
        <span>Mostrar senha</span>
      </label>
      {state.error ? (
        <p role="alert" className="alert mb-14">
          {state.error}
        </p>
      ) : null}
      <button
        className="btn btn-primary btn-block"
        type="submit"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? (
          <>
            <span className="spinner" aria-hidden="true" /> Entrando…
          </>
        ) : (
          "Entrar"
        )}
      </button>
    </form>
  );
}
