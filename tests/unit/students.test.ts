import { describe, expect, it } from "vitest";
import {
  STUDENT_MANAGEMENT_ERROR_CODES,
  validateStudentEmail,
  validateStudentName,
  validateStudentPassword,
  validateStudentProfile,
} from "@/modules/identity/domain/student-management";
import { createStudent } from "@/modules/identity/application/use-cases/create-student";
import { updateStudent } from "@/modules/identity/application/use-cases/update-student";
import { setStudentActive } from "@/modules/identity/application/use-cases/set-student-active";

const admin = { userId: "admin-1", role: "ADMIN" as const };
const student = { userId: "stu-1", role: "STUDENT" as const };

describe("student-management domain", () => {
  it("validates name, email and password", () => {
    expect(() => validateStudentName("  ")).toThrowError(
      expect.objectContaining({ code: STUDENT_MANAGEMENT_ERROR_CODES.INVALID_NAME }),
    );
    expect(validateStudentName("  Ana Souza  ")).toBe("Ana Souza");
    expect(() => validateStudentEmail("invalido")).toThrowError(
      expect.objectContaining({ code: STUDENT_MANAGEMENT_ERROR_CODES.INVALID_EMAIL }),
    );
    expect(validateStudentEmail("  ALUNO@Example.com ")).toBe("aluno@example.com");
    expect(() => validateStudentPassword("curta")).toThrowError(
      expect.objectContaining({ code: STUDENT_MANAGEMENT_ERROR_CODES.INVALID_PASSWORD }),
    );
    expect(() =>
      validateStudentProfile({ name: "Ana", email: "ana@example.com", password: "segredo123" }),
    ).not.toThrow();
  });
});

describe("createStudent use-case", () => {
  function deps(overrides: object = {}) {
    return {
      findUserByEmail: async () => null,
      hashPassword: async (p: string) => `HASHED:${p}`,
      createUser: async (input: { name: string; email: string; passwordHash: string }) => ({
        id: "new-1",
        ...input,
      }),
      ...overrides,
    };
  }
  const input = { name: "Ana Souza", email: "ana@example.com", password: "segredo123" };

  it("blocks STUDENT", async () => {
    await expect(createStudent(deps(), student, "stu-1", input)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects duplicate email (normalized)", async () => {
    await expect(
      createStudent(
        deps({ findUserByEmail: async () => ({ id: "other" }) }),
        admin,
        "admin-1",
        { ...input, email: "  ANA@example.com " },
      ),
    ).rejects.toMatchObject({ code: STUDENT_MANAGEMENT_ERROR_CODES.EMAIL_TAKEN });
  });

  it("rejects invalid input", async () => {
    await expect(
      createStudent(deps(), admin, "admin-1", { ...input, password: "curta" }),
    ).rejects.toMatchObject({ code: STUDENT_MANAGEMENT_ERROR_CODES.INVALID_PASSWORD });
  });

  it("hashes the password and delegates creation", async () => {
    const box: { saved: { name: string; email: string; passwordHash: string } | null } = {
      saved: null,
    };
    const result = await createStudent(
      deps({
        createUser: async (data: { name: string; email: string; passwordHash: string }) => {
          box.saved = data;
          return { id: "new-1", name: data.name, email: data.email };
        },
      }),
      admin,
      "admin-1",
      input,
    );
    expect(result).toMatchObject({ id: "new-1", name: "Ana Souza", email: "ana@example.com" });
    expect(box.saved?.passwordHash).toBe("HASHED:segredo123");
  });
});

describe("updateStudent use-case", () => {
  function deps(overrides: object = {}) {
    return {
      findUserById: async () => ({ id: "stu-9", role: "STUDENT" as const }),
      hashPassword: async (p: string) => `HASHED:${p}`,
      updateUser: async () => {},
      ...overrides,
    };
  }

  it("blocks STUDENT and unknown ids", async () => {
    await expect(
      updateStudent(deps(), student, "stu-9", { name: "Novo Nome" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      updateStudent(deps({ findUserById: async () => null }), admin, "missing", {
        name: "Novo Nome",
      }),
    ).rejects.toMatchObject({ code: STUDENT_MANAGEMENT_ERROR_CODES.NOT_FOUND });
  });

  it("refuses ADMIN targets", async () => {
    await expect(
      updateStudent(
        deps({ findUserById: async () => ({ id: "a1", role: "ADMIN" as const }) }),
        admin,
        "a1",
        { name: "X Y" },
      ),
    ).rejects.toMatchObject({ code: STUDENT_MANAGEMENT_ERROR_CODES.NOT_FOUND });
  });

  it("updates name only when password is blank", async () => {
    const box: { saved: { name?: string; passwordHash?: string } | null } = { saved: null };
    await updateStudent(
      deps({
        updateUser: async (_id: string, patch: { name?: string; passwordHash?: string }) => {
          box.saved = patch;
        },
      }),
      admin,
      "stu-9",
      { name: " Novo Nome ", password: "" },
    );
    expect(box.saved).toEqual({ name: "Novo Nome" });
  });

  it("re-hashes a new password", async () => {
    const box: { saved: { name?: string; passwordHash?: string } | null } = { saved: null };
    await updateStudent(
      deps({
        updateUser: async (_id: string, patch: { name?: string; passwordHash?: string }) => {
          box.saved = patch;
        },
      }),
      admin,
      "stu-9",
      { name: "Novo Nome", password: "novasenha123" },
    );
    expect(box.saved).toEqual({ name: "Novo Nome", passwordHash: "HASHED:novasenha123" });
  });
});

describe("setStudentActive use-case", () => {
  function deps(overrides: object = {}) {
    return {
      findUserById: async () => ({ id: "stu-9", role: "STUDENT" as const, active: true }),
      setUserActive: async () => {},
      revokeUserSessions: async () => {},
      ...overrides,
    };
  }

  it("blocks STUDENT and unknown ids", async () => {
    await expect(setStudentActive(deps(), student, "stu-9", false)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      setStudentActive(deps({ findUserById: async () => null }), admin, "missing", false),
    ).rejects.toMatchObject({ code: STUDENT_MANAGEMENT_ERROR_CODES.NOT_FOUND });
  });

  it("deactivating revokes sessions; no-op when unchanged", async () => {
    const calls: string[] = [];
    await setStudentActive(
      deps({
        setUserActive: async (id: string, active: boolean) => {
          calls.push(`active:${id}:${active}`);
        },
        revokeUserSessions: async (userId: string) => {
          calls.push(`revoke:${userId}`);
        },
      }),
      admin,
      "stu-9",
      false,
    );
    expect(calls).toEqual(["active:stu-9:false", "revoke:stu-9"]);

    calls.length = 0;
    await setStudentActive(
      deps({ findUserById: async () => ({ id: "s", role: "STUDENT" as const, active: false }) }),
      admin,
      "s",
      false,
    );
    expect(calls).toEqual([]);
  });
});
