import { AuthError, AUTH_ERROR_CODES } from "./errors";
import type { Role } from "./user";

export type SessionData = {
  userId: string;
  role: Role;
};

export function isAdmin(role: Role): boolean {
  return role === "ADMIN";
}

export function assertAuthenticated(
  session: SessionData | null,
): asserts session is SessionData {
  if (!session) {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
}

export function assertAdmin(session: SessionData | null): asserts session is SessionData {
  assertAuthenticated(session);
  if (!isAdmin(session.role)) {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
}
