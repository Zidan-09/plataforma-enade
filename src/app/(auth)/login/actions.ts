"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "@/modules/identity/domain/errors";
import { isValidEmail, isValidPassword } from "@/modules/identity/domain/user";
import { authenticateUser } from "@/modules/identity/application/use-cases/authenticate-user";
import { findUserByEmail } from "@/modules/identity/infrastructure/user-repository";
import { verifyPassword } from "@/modules/identity/infrastructure/password-hasher";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
  createSession,
  destroySession,
} from "@/modules/identity/infrastructure/session-store";

export type LoginState = { error: string | null };

function cookieFlags(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  };
}

/**
 * Server Action: adapter fino. Valida formato, delega ao caso de uso
 * e grava cookie opaco. Nunca retorna hash ou detalhe interno.
 */
export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!isValidEmail(email) || !isValidPassword(password)) {
    return { error: "Credenciais inválidas." };
  }

  let role: string;
  try {
    const user = await authenticateUser(
      { findByEmail: findUserByEmail, verifyPassword },
      { email, password },
    );
    role = user.role;
    const { token, expiresAt } = await createSession(user.id);
    const store = await cookies();
    store.set(SESSION_COOKIE_NAME, token, cookieFlags(expiresAt));
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Credenciais inválidas." };
    }
    return { error: "Falha temporária. Tente novamente." };
  }

  redirect(role === "ADMIN" ? "/admin" : "/student");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await destroySession(token);
  }
  store.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
