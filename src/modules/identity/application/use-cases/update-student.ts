import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  STUDENT_MANAGEMENT_ERROR_CODES,
  StudentManagementError,
  validateStudentName,
  validateStudentPassword,
} from "../../domain/student-management";

export type UpdateStudentDeps = {
  findUserById: (id: string) => Promise<{
    id: string;
    role: "ADMIN" | "STUDENT";
  } | null>;
  hashPassword: (password: string) => Promise<string>;
  updateUser: (id: string, input: {
    name?: string;
    passwordHash?: string;
  }) => Promise<void>;
};

export type UpdateStudentInput = {
  name: string;
  /** Nova senha; omitida quando só o nome muda. */
  password?: string;
};

/**
 * Edição de aluno pelo ADMIN (nome e/ou senha). Só STUDENT pode ser
 * editado por esta via (contas ADMIN não aparecem na gestão).
 */
export async function updateStudent(
  deps: UpdateStudentDeps,
  session: SessionData | null,
  studentId: string,
  input: UpdateStudentInput,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const name = validateStudentName(input.name);
  const row = await deps.findUserById(studentId);
  if (!row || row.role !== "STUDENT") {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.NOT_FOUND,
      "aluno não encontrado",
    );
  }
  const patch: { name?: string; passwordHash?: string } = { name };
  if (input.password !== undefined && input.password !== "") {
    validateStudentPassword(input.password);
    patch.passwordHash = await deps.hashPassword(input.password);
  }
  await deps.updateUser(studentId, patch);
}
