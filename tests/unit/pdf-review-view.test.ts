import { describe, expect, it } from "vitest";
import { toReviewViewModel } from "@/modules/pdf-processing/presentation/review-view";

const imp = {
  id: "imp-1",
  originalFileName: "enade.pdf",
  status: "COMPLETED",
  pageCount: 2,
  errorMessage: null,
  reviewedAt: null,
};

describe("toReviewViewModel (PB04 / RF04)", () => {
  it("segrega IGNORED das pendentes preservando a ordem", () => {
    const vm = toReviewViewModel(imp, [
      {
        id: "q2",
        detectedNumber: 2,
        detectedStatement: "Segunda?",
        detectedAlternatives: [{ label: "A", content: "a" }],
        page: 1,
        method: "TEXT",
        ignoredReason: null,
        alerts: [],
      },
      {
        id: "q1",
        detectedNumber: 1,
        detectedStatement: "Primeira?",
        detectedAlternatives: [{ label: "A", content: "a" }],
        page: 1,
        method: "TEXT",
        ignoredReason: null,
        alerts: ["IMAGE_ON_PAGE"],
      },
      {
        id: "qx",
        detectedNumber: null,
        detectedStatement: "",
        detectedAlternatives: [],
        page: 2,
        method: "TEXT",
        ignoredReason: "NON_TEXTUAL_CONTENT",
        alerts: [],
      },
    ]);
    expect(vm.pending.map((q) => q.id)).toEqual(["q2", "q1"]);
    expect(vm.ignored.map((q) => q.id)).toEqual(["qx"]);
    expect(vm.pending[1].alerts).toEqual(["IMAGE_ON_PAGE"]);
  });

  it("nunca mistura questão ignorada nas pendentes (ADR-006)", () => {
    const vm = toReviewViewModel(imp, [
      {
        id: "qx",
        detectedNumber: 7,
        detectedStatement: "Figura?",
        detectedAlternatives: [{ label: "A", content: "a" }],
        page: 2,
        method: "TEXT",
        ignoredReason: "NON_TEXTUAL_CONTENT",
        alerts: [],
      },
    ]);
    expect(vm.pending).toHaveLength(0);
    expect(vm.ignored).toHaveLength(1);
  });

  it("tolera payloads malformados sem quebrar a tela", () => {
    const vm = toReviewViewModel(imp, [
      {
        id: "bad",
        detectedNumber: null,
        detectedStatement: null,
        detectedAlternatives: [{ label: 1, content: null }, "lixo"],
        page: 1,
        method: "TEXT",
        ignoredReason: null,
        alerts: "nao-lista",
      },
    ]);
    expect(vm.pending[0].statement).toBe("");
    expect(vm.pending[0].alternatives).toEqual([]);
    expect(vm.pending[0].alerts).toEqual([]);
  });

  it("conta gabaritos faltantes excluindo discursiva sem alternativas", () => {
    const vm = toReviewViewModel(imp, [
      {
        id: "q1",
        detectedNumber: 1,
        detectedStatement: "Com gabarito?",
        detectedAlternatives: [{ label: "A", content: "a" }],
        page: 1,
        method: "TEXT",
        ignoredReason: null,
        alerts: [],
        correctLabel: "A",
      },
      {
        id: "q2",
        detectedNumber: 2,
        detectedStatement: "Sem gabarito?",
        detectedAlternatives: [{ label: "A", content: "a" }],
        page: 1,
        method: "TEXT",
        ignoredReason: null,
        alerts: [],
        correctLabel: null,
      },
      {
        id: "qd",
        detectedNumber: null,
        detectedStatement: "Discursiva",
        detectedAlternatives: [],
        page: 2,
        method: "TEXT",
        ignoredReason: null,
        alerts: [],
        correctLabel: null,
      },
    ]);
    expect(vm.answerKey).toMatchObject({ total: 3, marked: 1 });
    expect(vm.answerKey.missingRequired).toBe(1);
  });

  it("expõe metadados do import sem dados internos", () => {
    const vm = toReviewViewModel(
      { ...imp, errorMessage: "arquivo inválido", reviewedAt: new Date(0) },
      [],
    );
    expect(vm).toMatchObject({
      fileName: "enade.pdf",
      status: "COMPLETED",
      pageCount: 2,
      errorMessage: "arquivo inválido",
    });
    expect(vm.reviewedAt).not.toBeNull();
    expect("passwordHash" in vm).toBe(false);
    expect("tokenHash" in vm).toBe(false);
  });
});
