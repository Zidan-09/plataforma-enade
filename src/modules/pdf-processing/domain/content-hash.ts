import { createHash } from "node:crypto";

/** SHA-256 do bytes: auditoria e dedup sem reter o binário. */
export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
