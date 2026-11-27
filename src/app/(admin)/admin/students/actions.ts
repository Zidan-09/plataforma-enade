"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { assertAdmin } from "@/modules/identity/domain/policies";
import { AuthError } from "@/modules/identity/domain/errors";
import { createStudent } from "@/modules/identity/application/use-cases/create-student";
import { updateStudent } from "@/modules/identity/application/use-cases/update-student";
import { setStudentActive } from "@/modules/identity/application/use-cases/set-student-active";
import { StudentManagementError } from "@/modules/identity/domain/student-management";
import {
  createUser,
  findUserByEmail,
  findUserById,
  listStudents,
  setUserActive,
  updateUser,
} from "@/modules/identity/infrastructure/user-repository";
import { hashPassword } from "@/modules/identity/infrastructure/password-hasher";
import { revokeUserSessions } from "@/modules/identity/infrastructure/session-store";

export type StudentActionState = { error: string | null; ok: boolean };

const FORBIDDEN_MSG = "Acesso restrito ao administrador.";

export async function getStudents() {
  const session = await getCurrentSession();
  assertAdmin(session);
  return listStudents();
}

export async function createStudentAction(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await createStudent(
      { findUserByEmail, hashPassword, createUser },
      session,
      session.userId,
      {
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      },
    );
  } catch (err) {
    if (err instanceof StudentManagementError || err instanceof AuthError) {
      return { error: err instanceof StudentManagementError ? err.message : FORBIDDEN_MSG, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath("/admin/students");
  return { error: null, ok: true };
}

export async function updateStudentAction(
  studentId: string,
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await updateStudent(
      { findUserById, hashPassword, updateUser },
      session,
      studentId,
      {
        name: String(formData.get("name") ?? ""),
        password: String(formData.get("password") ?? ""),
      },
    );
  } catch (err) {
    if (err instanceof StudentManagementError || err instanceof AuthError) {
      return { error: err instanceof StudentManagementError ? err.message : FORBIDDEN_MSG, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath(`/admin/students/${studentId}`);
  return { error: null, ok: true };
}

export async function setStudentActiveAction(
  studentId: string,
  active: boolean,
  _prev: StudentActionState,
): Promise<StudentActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await setStudentActive(
      { findUserById, setUserActive, revokeUserSessions },
      session,
      studentId,
      active,
    );
  } catch (err) {
    if (err instanceof StudentManagementError || err instanceof AuthError) {
      return { error: err instanceof StudentManagementError ? err.message : FORBIDDEN_MSG, ok: false };
    }
    return { error: "Falha temporária. Tente novamente.", ok: false };
  }
  revalidatePath("/admin/students");
  return { error: null, ok: true };
}
