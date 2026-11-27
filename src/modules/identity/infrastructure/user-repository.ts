import { prisma } from "@/shared/infrastructure/db";
import { normalizeEmail } from "../domain/user";
import type { StoredUser } from "../application/dto";

/**
 * Repositório de leitura para autenticação. Retorna tipo explícito
 * do domínio (nunca o model Prisma direto para a presentation).
 */
export async function findUserByEmail(
  email: string,
): Promise<StoredUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true, name: true, email: true, passwordHash: true, role: true, active: true },
  });
  if (!user) return null;
  return toStoredUser(user);
}

function toStoredUser(user: {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  active: boolean;
}): StoredUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role === "ADMIN" ? "ADMIN" : "STUDENT",
    active: user.active,
  };
}
