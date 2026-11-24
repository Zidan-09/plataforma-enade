export type Role = "ADMIN" | "STUDENT";

export type SafeUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (normalized.length < 5 || normalized.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}
