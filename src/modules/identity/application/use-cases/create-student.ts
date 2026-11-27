import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  STUDENT_MANAGEMENT_ERROR_CODES,
  StudentManagementError,
  validateStudentProfile,
} from "../../domain/student-management";

export type CreateStudentDeps = {
  findUserByEmail: (email: string) => Promise<{ id: string } | null>;
  hashPassword: (password: string) => Promise<string>;
  createUser: (input: {
    name: string;
    email: string;
    passwordHash: string;
  }) => Promise<{ id: string; name: string; email: string }>;
};

export type CreateStudentInput = {
  name: string;
  email: string;
  password: string;
};

/**
 * Cadastro de aluno pelo ADMIN. Role sempre STUDENT (travada no
 * servidor: a UI nem oferece escolha). E-mail normalizado e único.
 */
export async function createStudent(
  deps: CreateStudentDeps,
  session: SessionData | null,
  actorUserId: string,
  input: CreateStudentInput,
): Promise<{ id: string; name: string; email: string }> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const { name, email } = validateStudentProfile(input);
  const existing = await deps.findUserByEmail(email);
  if (existing) {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.EMAIL_TAKEN,
      "e-mail já cadastrado",
    );
  }
  const passwordHash = await deps.hashPassword(input.password);
  return deps.createUser({ name, email, passwordHash });
}
