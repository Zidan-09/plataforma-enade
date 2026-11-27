import { describe, expect, it } from "vitest";
import { authenticateUser } from "@/modules/identity/application/use-cases/authenticate-user";
import { AuthError } from "@/modules/identity/domain/errors";
import {
  assertAdmin,
  assertAuthenticated,
} from "@/modules/identity/domain/policies";
import { isValidEmail, isValidPassword } from "@/modules/identity/domain/user";

describe("identity domain + authenticate use-case (PB01)", () => {
  it("validates email and password formats", () => {
    expect(isValidEmail("admin@example.com")).toBe(true);
    expect(isValidEmail("invalido")).toBe(false);
    expect(isValidPassword("12345678")).toBe(true);
    expect(isValidPassword("curta")).toBe(false);
  });

  it("authenticates with correct credentials and strips the hash", async () => {
    const result = await authenticateUser(
      {
        findByEmail: async () => ({
          id: "u1",
          name: "Admin",
          email: "admin@example.com",
          passwordHash: "HASH",
          role: "ADMIN" as const,
          active: true,
        }),
        verifyPassword: async (h, p) => h === "HASH" && p === "segredo123",
      },
      { email: "  ADMIN@example.com ", password: "segredo123" },
    );
    expect(result).toEqual({
      id: "u1",
      name: "Admin",
      email: "admin@example.com",
      role: "ADMIN",
    });
    expect("passwordHash" in result).toBe(false);
  });

  it("rejects unknown email with generic credentials error", async () => {
    await expect(
      authenticateUser(
        {
          findByEmail: async () => null,
          verifyPassword: async () => true,
        },
        { email: "ninguem@example.com", password: "segredo123" },
      ),
    ).rejects.toBeInstanceOf(AuthError);
  });

  it("rejects wrong password with the same generic error", async () => {
    await expect(
      authenticateUser(
        {
          findByEmail: async () => ({
            id: "u1",
            name: "A",
            email: "a@example.com",
            passwordHash: "HASH",
            role: "STUDENT" as const,
            active: true,
          }),
          verifyPassword: async () => false,
        },
        { email: "a@example.com", password: "errada123" },
      ),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("rejects deactivated accounts with the same generic error", async () => {
    await expect(
      authenticateUser(
        {
          findByEmail: async () => ({
            id: "u1",
            name: "A",
            email: "a@example.com",
            passwordHash: "HASH",
            role: "STUDENT" as const,
            active: false,
          }),
          verifyPassword: async () => true,
        },
        { email: "a@example.com", password: "certa1234" },
      ),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("blocks STUDENT on admin-only policies (autorização negativa)", () => {
    expect(() =>
      assertAuthenticated(null),
    ).toThrow(expect.objectContaining({ code: "UNAUTHORIZED" }));
    expect(() =>
      assertAdmin({ userId: "u1", role: "STUDENT" }),
    ).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() =>
      assertAdmin({ userId: "u1", role: "ADMIN" }),
    ).not.toThrow();
  });
});
