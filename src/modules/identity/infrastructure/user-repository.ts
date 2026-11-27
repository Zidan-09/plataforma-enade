import type { PrismaClient } from "@prisma/client";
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

/**
 * Gestão de alunos (ADMIN): criação, leitura, edição e ativo/inativo.
 * Nunca expõe hash fora do módulo de autenticação.
 */
export async function createUser(
  input: {
    name: string;
    email: string;
    passwordHash: string;
  },
  client: PrismaClient = prisma,
): Promise<{ id: string; name: string; email: string }> {
  const user = await client.user.create({
    data: {
      name: input.name,
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      role: "STUDENT",
      active: true,
    },
    select: { id: true, name: true, email: true },
  });
  return user;
}

export async function findUserById(
  id: string,
  client: PrismaClient = prisma,
): Promise<{ id: string; role: "ADMIN" | "STUDENT"; active: boolean } | null> {
  const user = await client.user.findUnique({
    where: { id },
    select: { id: true, role: true, active: true },
  });
  if (!user) return null;
  return {
    id: user.id,
    role: user.role === "ADMIN" ? "ADMIN" : "STUDENT",
    active: user.active,
  };
}

export async function listStudents(
  client: PrismaClient = prisma,
): Promise<
  { id: string; name: string; email: string; active: boolean; createdAt: Date }[]
> {
  const rows = await client.user.findMany({
    where: { role: "STUDENT" },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, active: true, createdAt: true },
  });
  return rows;
}

export async function getUserForEdit(
  id: string,
  client: PrismaClient = prisma,
): Promise<{ id: string; name: string; email: string; role: "ADMIN" | "STUDENT"; active: boolean } | null> {
  const user = await client.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "ADMIN" ? "ADMIN" : "STUDENT",
    active: user.active,
  };
}

export async function updateUser(
  id: string,
  input: { name?: string; passwordHash?: string },
  client: PrismaClient = prisma,
): Promise<void> {
  await client.user.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.passwordHash !== undefined ? { passwordHash: input.passwordHash } : {}),
    },
  });
}

export async function setUserActive(
  id: string,
  active: boolean,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.user.update({ where: { id }, data: { active } });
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
