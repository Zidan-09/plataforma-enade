import { hash, verify } from "@node-rs/argon2";

/**
 * ADR-003: Argon2id para credenciais gerenciadas pela aplicação.
 * @node-rs/argon2: binários pré-compilados (sem node-gyp), licença
 * MIT/Apache-2.0, mantido, adequado a serverless.
 */
export async function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
