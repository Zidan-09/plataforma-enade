import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  STUDENT_MANAGEMENT_ERROR_CODES,
  StudentManagementError,
} from "../../domain/student-management";

export type SetStudentActiveDeps = {
  findUserById: (id: string) => Promise<{
    id: string;
    role: "ADMIN" | "STUDENT";
    active: boolean;
  } | null>;
  setUserActive: (id: string, active: boolean) => Promise<void>;
  revokeUserSessions: (userId: string) => Promise<void>;
};

/**
 * Ativa/desativa aluno pelo ADMIN. Desativar revoga as sessões (o aluno
 * cai no próximo request) e bloqueia novos logins; reativar libera.
 * Só STUDENT passa por esta via.
 */
export async function setStudentActive(
  deps: SetStudentActiveDeps,
  session: SessionData | null,
  studentId: string,
  active: boolean,
): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
  const row = await deps.findUserById(studentId);
  if (!row || row.role !== "STUDENT") {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.NOT_FOUND,
      "aluno não encontrado",
    );
  }
  if (row.active === active) return;
  await deps.setUserActive(studentId, active);
  if (!active) {
    await deps.revokeUserSessions(studentId);
  }
}
