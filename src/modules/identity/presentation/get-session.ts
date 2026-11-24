import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  getSessionByToken,
} from "../infrastructure/session-store";
import type { SessionData } from "../domain/policies";

/**
 * Adapter de entrada: lê o cookie de sessão e resolve a identidade.
 * Usado por layouts/páginas/actions para autorizar no servidor.
 */
export async function getCurrentSession(): Promise<SessionData | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getSessionByToken(token);
}
