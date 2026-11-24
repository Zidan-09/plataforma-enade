"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  return (
    <form action={formAction}>
      <label htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" required autoComplete="email" />
      <label htmlFor="password">Senha</label>
      <input
        id="password"
        name="password"
        type="password"
        required
        minLength={8}
        autoComplete="current-password"
      />
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button type="submit" disabled={pending}>
        Entrar
      </button>
    </form>
  );
}
