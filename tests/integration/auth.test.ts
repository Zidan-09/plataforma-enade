import "dotenv/config";
import { cleanDatabase } from "../helpers/clean-db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { authenticateUser } from "@/modules/identity/application/use-cases/authenticate-user";
import {
  createSession,
  destroySession,
  getSessionByToken,
  hashSessionToken,
} from "@/modules/identity/infrastructure/session-store";
import {
  hashPassword,
  verifyPassword,
} from "@/modules/identity/infrastructure/password-hasher";
import { normalizeEmail } from "@/modules/identity/domain/user";
import {
  createUser,
  setUserActive,
} from "@/modules/identity/infrastructure/user-repository";
import { revokeUserSessions } from "@/modules/identity/infrastructure/session-store";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://enade:enade@localhost:5433/enade_test";

let db: PrismaClient;

beforeAll(() => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testUrl }),
  });
});

afterAll(async () => {
  await db.$disconnect();
});

async function cleanAuth() {
  await cleanDatabase(db);
}

describe("PB01 auth integration (PostgreSQL real)", () => {
  it("persists ADMIN with Argon2id hash and authenticates end-to-end", async () => {
    await cleanAuth();
    const suffix = Date.now().toString(36);
    const email = normalizeEmail(`Admin-Int-${suffix}@example.com`);

    const created = await db.user.create({
      data: {
        name: "Admin Int",
        email,
        passwordHash: await hashPassword("segredo123"),
        role: "ADMIN",
      },
    });
    expect(created.passwordHash).not.toContain("segredo123");

    const authed = await authenticateUser(
      {
        findByEmail: async (e) => {
          const u = await db.user.findUnique({ where: { email: e } });
          if (!u) return null;
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            passwordHash: u.passwordHash,
            role: u.role === "ADMIN" ? "ADMIN" : "STUDENT",
            active: u.active,
          };
        },
        verifyPassword,
      },
      { email, password: "segredo123" },
    );
    expect(authed.role).toBe("ADMIN");
    expect("passwordHash" in authed).toBe(false);
  });

  it("stores only the token hash and resolves the session", async () => {
    await cleanAuth();
    const user = await db.user.create({
      data: {
        name: "Aluno",
        email: `aluno-${Date.now().toString(36)}@example.com`,
        passwordHash: await hashPassword("segredo123"),
        role: "STUDENT",
      },
    });

    const { token } = await createSession(user.id, db);
    const stored = await db.session.findFirst({ where: { userId: user.id } });
    expect(stored).not.toBeNull();
    expect(stored?.tokenHash).toBe(hashSessionToken(token));
    expect(stored?.tokenHash).not.toContain(token);

    const session = await getSessionByToken(token, db);
    expect(session).toMatchObject({ userId: user.id, role: "STUDENT" });
  });

  it("revokes the session on logout (idempotent)", async () => {
    await cleanAuth();
    const user = await db.user.create({
      data: {
        name: "Aluno",
        email: `logout-${Date.now().toString(36)}@example.com`,
        passwordHash: await hashPassword("segredo123"),
        role: "STUDENT",
      },
    });
    const { token } = await createSession(user.id, db);
    await destroySession(token, db);
    await expect(getSessionByToken(token, db)).resolves.toBeNull();
    await expect(destroySession(token, db)).resolves.toBeUndefined();
  });

  it("rejects expired sessions", async () => {
    await cleanAuth();
    const user = await db.user.create({
      data: {
        name: "Aluno",
        email: `exp-${Date.now().toString(36)}@example.com`,
        passwordHash: await hashPassword("segredo123"),
        role: "STUDENT",
      },
    });
    const { token } = await createSession(user.id, db);
    await db.session.update({
      where: { tokenHash: hashSessionToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(getSessionByToken(token, db)).resolves.toBeNull();
  });
});

describe("student lifecycle integration (PostgreSQL real)", () => {
  it("creates, authenticates, deactivates (revoking sessions) and blocks login", async () => {
    await cleanAuth();
    const suffix = Date.now().toString(36);
    const email = `aluno-ciclo-${suffix}@example.com`;

    const created = await createUser(
      { name: "Aluno Ciclo", email, passwordHash: await hashPassword("segredo123") },
      db,
    );
    const stored = await db.user.findUnique({ where: { email } });
    expect(stored?.role).toBe("STUDENT");
    expect(stored?.active).toBe(true);

    const findByEmail = async (e: string) => {
      const u = await db.user.findUnique({ where: { email: e } });
      if (!u) return null;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: u.passwordHash,
        role: u.role === "ADMIN" ? ("ADMIN" as const) : ("STUDENT" as const),
        active: u.active,
      };
    };
    const authed = await authenticateUser(
      { findByEmail, verifyPassword },
      { email, password: "segredo123" },
    );
    expect(authed.email).toBe(email);

    const { token } = await createSession(created.id, db);
    await setUserActive(created.id, false, db);
    await revokeUserSessions(created.id, db);
    await expect(getSessionByToken(token, db)).resolves.toBeNull();
    await expect(
      authenticateUser({ findByEmail, verifyPassword }, { email, password: "segredo123" }),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  });
});
