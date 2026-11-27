import { AuthError, AUTH_ERROR_CODES } from "../../domain/errors";
import { normalizeEmail } from "../../domain/user";
import type { LoginInput, LoginResult, StoredUser } from "../dto";

export type AuthenticateDeps = {
  findByEmail: (email: string) => Promise<StoredUser | null>;
  verifyPassword: (hash: string, password: string) => Promise<boolean>;
};

/**
 * RF01: autentica ADMIN ou STUDENT com credenciais individuais.
 * Erro sempre genérico para não revelar se o e-mail existe.
 */
export async function authenticateUser(
  deps: AuthenticateDeps,
  input: LoginInput,
): Promise<LoginResult> {
  const email = normalizeEmail(input.email);
  if (!email || !input.password) {
    throw new AuthError(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
  }
  const stored = await deps.findByEmail(email);
  if (!stored) {
    throw new AuthError(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
  }
  // Conta desativada: mesma mensagem genérica (não revela o motivo).
  if (!stored.active) {
    throw new AuthError(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
  }
  const ok = await deps.verifyPassword(stored.passwordHash, input.password);
  if (!ok) {
    throw new AuthError(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
  }
  return {
    id: stored.id,
    name: stored.name,
    email: stored.email,
    role: stored.role,
  };
}
