import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/shared/infrastructure/db";
import type { SessionData } from "../domain/policies";

export const SESSION_COOKIE_NAME = "enade_session";
export const SESSION_TTL_DAYS = 7;

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Sessão opaca: cookie carrega token aleatório; banco guarda apenas
 * o SHA-256. Permite revogação (logout) e não expõe dados.
 * O client é injetável para testes usarem o banco de teste.
 */
export async function createSession(
  userId: string,
  client: PrismaClient = prisma,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );
  await client.session.create({
    data: { tokenHash: hashSessionToken(token), userId, expiresAt },
  });
  return { token, expiresAt };
}

export async function getSessionByToken(
  token: string,
  client: PrismaClient = prisma,
): Promise<SessionData | null> {
  if (!token) return null;
  let tokenHash: string;
  try {
    tokenHash = hashSessionToken(token);
  } catch {
    return null;
  }
  const session = await client.session.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, role: true } } },
  });
  if (!session) return null;
  // Comparação timing-safe do identificador (defesa em profundidade).
  try {
    const a = Buffer.from(session.tokenHash, "hex");
    const b = Buffer.from(tokenHash, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  if (session.expiresAt.getTime() <= Date.now()) {
    await client.session
      .delete({ where: { id: session.id } })
      .catch(() => {});
    return null;
  }
  return {
    userId: session.user.id,
    role: session.user.role === "ADMIN" ? "ADMIN" : "STUDENT",
  };
}

export async function destroySession(
  token: string,
  client: PrismaClient = prisma,
): Promise<void> {
  try {
    await client.session.delete({
      where: { tokenHash: hashSessionToken(token) },
    });
  } catch {
    // Logout idempotente: sessão ausente não é erro para o usuário.
  }
}

/**
 * Revoga todas as sessões do usuário (ex.: desativação de aluno).
 * Ausência de sessões não é erro.
 */
export async function revokeUserSessions(
  userId: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.session.deleteMany({ where: { userId } });
}
