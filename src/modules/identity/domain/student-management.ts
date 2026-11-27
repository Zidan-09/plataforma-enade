import { isValidEmail, isValidPassword, normalizeEmail } from "./user";

export const STUDENT_MANAGEMENT_ERROR_CODES = {
  EMAIL_TAKEN: "EMAIL_TAKEN",
  NOT_FOUND: "NOT_FOUND",
  INVALID_NAME: "INVALID_NAME",
  INVALID_EMAIL: "INVALID_EMAIL",
  INVALID_PASSWORD: "INVALID_PASSWORD",
} as const;

export type StudentManagementErrorCode =
  (typeof STUDENT_MANAGEMENT_ERROR_CODES)[keyof typeof STUDENT_MANAGEMENT_ERROR_CODES];

export class StudentManagementError extends Error {
  readonly code: StudentManagementErrorCode;

  constructor(code: StudentManagementErrorCode, message: string) {
    super(message);
    this.name = "StudentManagementError";
    this.code = code;
  }
}

/** Nome exibido na plataforma: 2–100 chars após trim. */
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 100;

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Nome exibido na plataforma, normalizado. */
export function validateStudentName(name: string): string {
  const normalized = normalizeName(name);
  if (normalized.length < MIN_NAME_LENGTH || normalized.length > MAX_NAME_LENGTH) {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.INVALID_NAME,
      `nome deve ter de ${MIN_NAME_LENGTH} a ${MAX_NAME_LENGTH} caracteres`,
    );
  }
  return normalized;
}

/** E-mail normalizado ou erro. */
export function validateStudentEmail(email: string): string {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.INVALID_EMAIL,
      "e-mail inválido",
    );
  }
  return normalized;
}

/** Senha obrigatória (8–128, mesma regra do login). */
export function validateStudentPassword(password: string): void {
  if (!isValidPassword(password)) {
    throw new StudentManagementError(
      STUDENT_MANAGEMENT_ERROR_CODES.INVALID_PASSWORD,
      "senha deve ter de 8 a 128 caracteres",
    );
  }
}

/**
 * Valida perfil completo na criação (nome + e-mail + senha).
 */
export function validateStudentProfile(input: {
  name: string;
  email: string;
  password: string;
}): { name: string; email: string } {
  validateStudentPassword(input.password);
  return {
    name: validateStudentName(input.name),
    email: validateStudentEmail(input.email),
  };
}
