import { describe, expect, it } from "vitest";
import {
  ATTEMPT_ERROR_CODES,
  AttemptError,
} from "@/modules/assessments/domain/attempt";
import { attemptErrorMessage } from "@/modules/assessments/presentation/attempt-messages";

describe("attempt error messages for students", () => {
  it("maps every domain code to a sentence-case, non-technical text", () => {
    for (const code of Object.values(ATTEMPT_ERROR_CODES)) {
      const text = attemptErrorMessage(new AttemptError(code, "mensagem interna"));
      expect(text).not.toBe("mensagem interna");
      expect(text.charAt(0)).toBe(text.charAt(0).toUpperCase());
      expect(text.endsWith(".")).toBe(true);
    }
  });

  it("never exposes the internal message of an unknown error", () => {
    const text = attemptErrorMessage(new Error("connect ECONNREFUSED 10.0.0.5:5432"));
    expect(text).not.toContain("ECONNREFUSED");
    expect(text).not.toContain("10.0.0.5");
  });

  it("uses the generic text for a plain AttemptError-free failure", () => {
    expect(attemptErrorMessage("string bruta")).toBe(
      "Não foi possível concluir a ação. Tente novamente.",
    );
  });
});
