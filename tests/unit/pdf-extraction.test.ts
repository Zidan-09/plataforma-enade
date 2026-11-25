import { describe, expect, it } from "vitest";
import { runPdfExtraction } from "@/modules/pdf-processing/application/use-cases/run-pdf-extraction";
import { PdfExtractionError } from "@/modules/pdf-processing/domain/extraction-errors";
import { parseQuestionsFromPages } from "@/modules/pdf-processing/domain/question-parser";
import { extractPdfPages } from "@/modules/pdf-processing/infrastructure/pdf-text-extractor";
import type { ExtractedRowInput } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { makeImageOnlyPdf, makeTextPdf } from "../fixtures/pdf-fixtures";

const admin = { userId: "admin-1", role: "ADMIN" as const };

function extractionDeps(status = "PENDING") {
  const calls: string[] = [];
  let rows: ExtractedRowInput[] = [];
  return {
    calls,
    getRows: () => rows,
    findImportById: async (id: string) => ({ id, status }),
    markProcessing: async (id: string) => {
      calls.push(`processing:${id}`);
    },
    markCompleted: async (id: string, pageCount: number) => {
      calls.push(`completed:${id}:${pageCount}`);
    },
    markFailed: async (id: string, code: string, message: string) => {
      calls.push(`failed:${id}:${code}:${message.slice(0, 20)}`);
    },
    readTempPdf: async () => new Uint8Array(Buffer.from("%PDF-1.7\n%%EOF", "utf8")),
    replaceExtracted: async (_importId: string, r: ExtractedRowInput[]) => {
      rows = r;
      return r.length;
    },
  };
}

describe("question-parser (PB03)", () => {
  it("extrai numeração, enunciado e alternativas preservando ordem", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 1,
        hasImage: false,
        text: [
          "QUESTÃO 1",
          "Enunciado da primeira questão?",
          "A) alternativa a",
          "B) alternativa b",
          "C) alternativa c",
          "QUESTÃO 2",
          "Segunda questão com continuação",
          "do enunciado em duas linhas.",
          "(A) primeira",
          "(B) segunda",
        ].join("\n"),
      },
    ]);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ detectedNumber: 1, page: 1 });
    expect(parsed[0].statement).toContain("primeira questão");
    expect(parsed[0].alternatives.map((a) => a.label)).toEqual(["A", "B", "C"]);
    expect(parsed[1].statement).toContain("duas linhas");
    expect(parsed[1].alternatives).toHaveLength(2);
  });

  it("ignora instruções numeradas da capa antes da primeira QUESTÃO", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 1,
        hasImage: false,
        text: [
          "1. Verifique se você recebeu o CARTÃO-RESPOSTA.",
          "2. Confira se o caderno contém as questões.",
          "10. Entregue o material ao chefe de sala.",
          "QUESTÃO 1",
          "Enunciado real?",
          "A) a",
          "B) b",
        ].join("\n"),
      },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({ detectedNumber: 1, page: 1 });
    expect(parsed[0].statement).toContain("Enunciado real");
  });

  it("anexa blocos TEXTO à questão seguinte em vez de criar questões", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 2,
        hasImage: false,
        text: [
          "QUESTÃO 1",
          "Primeira?",
          "A) a",
          "B) b",
          "TEXTO 1",
          "Conteúdo de apoio da segunda.",
          "QUESTÃO 2",
          "Segunda?",
          "A) a",
          "B) b",
        ].join("\n"),
      },
    ]);
    expect(parsed).toHaveLength(2);
    expect(parsed[1].statement).toContain("Conteúdo de apoio");
    expect(parsed[1].statement).toContain("Segunda?");
    expect(parsed[1].alternatives).toHaveLength(2);
  });

  it("não quebra questão com item numerado antes das alternativas", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 1,
        hasImage: false,
        text: [
          "QUESTÃO 1",
          "Enunciado com itens:",
          "1. primeiro item",
          "2. segundo item",
          "A) a",
          "B) b",
        ].join("\n"),
      },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].statement).toContain("primeiro item");
    expect(parsed[0].alternatives).toHaveLength(2);
  });

  it("sinaliza questão incompleta e numeração duplicada após o início", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 1,
        hasImage: false,
        text: "QUESTÃO 1\nCom alternativas\nA) só uma\n1. Fragmento órfão\n1. Repetido",
      },
    ]);
    // "1. Repetido" continua o enunciado do fragmento (ainda sem
    // alternativas) em vez de abrir terceira questão.
    expect(parsed).toHaveLength(2);
    expect(parsed[1].alerts).toContain("INCOMPLETE_NO_ALTERNATIVES");
    expect(parsed[1].alerts).toContain("DUPLICATE_NUMBER");
  });

  it("lê alternativas ENADE com letra + espaços e filtra boilerplate", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 2,
        hasImage: false,
        text: [
          "FORMAÇÃO GERAL 2 ENADE2025ENADE2025ENADE2025",
          "QUESTÃO 01",
          "Enunciado?",
          "A   primeira",
          "B   segunda",
          "Área livre",
          "*R180120252*",
        ].join("\n"),
      },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].alternatives.map((a) => a.label)).toEqual(["A", "B"]);
    expect(parsed[0].alternatives[1].content).toBe("segunda");
  });

  it("encerra no questionário de percepção (avaliação global)", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 39,
        hasImage: false,
        text: "QUESTÃO 35\nÚltima real?\nA) a\nB) b",
      },
      {
        pageNumber: 40,
        hasImage: false,
        text: "AVALIAÇÃO GLOBAL DA PROVA\nQUESTÃO 01\nQuanto tempo?\nA   pouco",
      },
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({ detectedNumber: 35 });
  });

  it("aceita QUESTÃO com número na linha seguinte e discursiva sem número", () => {
    const parsed = parseQuestionsFromPages([
      {
        pageNumber: 1,
        hasImage: false,
        text: "QUESTÃO\n1 Enunciado quebrado?\nA) a\nB) b",
      },
      {
        pageNumber: 2,
        hasImage: false,
        text: "QUESTÃO DISCURSIVA\nElabore um texto.",
      },
    ]);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ detectedNumber: 1 });
    expect(parsed[1]).toMatchObject({ detectedNumber: null });
    expect(parsed[1].statement).toContain("DISCURSIVA");
  });

  it("marca questão sem texto em página com imagem como não textual", () => {
    const parsed = parseQuestionsFromPages([
      { pageNumber: 3, hasImage: true, text: "QUESTÃO 7\nA) x" },
    ]);
    expect(parsed[0].alerts).toContain("IMAGE_ON_PAGE");
    expect(parsed[0].probablyNonTextual).toBe(false);
  });
});

describe("pdf-text-extractor (pdfjs real, PB03)", () => {
  it("lê texto e conta páginas de PDF digital", async () => {
    const bytes = await makeTextPdf([
      ["QUESTÃO 1", "Enunciado?", "A) a", "B) b"],
      ["QUESTÃO 2", "Outro?", "A) a", "B) b"],
    ]);
    const { pageCount, pages } = await extractPdfPages(bytes);
    expect(pageCount).toBe(2);
    expect(pages[0].text).toContain("QUESTÃO 1");
    expect(pages[1].text).toContain("QUESTÃO 2");
    expect(pages[0].hasImage).toBe(false);
  });

  it("detecta imagem embutida na página", async () => {
    const bytes = await makeImageOnlyPdf();
    const { pages } = await extractPdfPages(bytes);
    expect(pages).toHaveLength(1);
    expect(pages[0].hasImage).toBe(true);
    expect(pages[0].text).toBe("");
  });

  it("rejeita bytes que não são PDF", async () => {
    await expect(
      extractPdfPages(new Uint8Array(Buffer.from("nao é pdf", "utf8"))),
    ).rejects.toBeInstanceOf(PdfExtractionError);
  });
});

describe("run-pdf-extraction use-case (PB03)", () => {
  it("bloqueia STUDENT e importação já processada", async () => {
    const d = extractionDeps();
    await expect(
      runPdfExtraction(
        { ...d, extractPages: async () => ({ pageCount: 1, pages: [] }) },
        { userId: "s", role: "STUDENT" },
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const done = extractionDeps("COMPLETED");
    await expect(
      runPdfExtraction(
        { ...done, extractPages: async () => ({ pageCount: 1, pages: [] }) },
        admin,
        "imp-1",
      ),
    ).rejects.toMatchObject({ code: "ALREADY_PROCESSED" });
  });

  it("falha explícita quando página exige OCR sem renderizador", async () => {
    const d = extractionDeps();
    await expect(
      runPdfExtraction(
        {
          ...d,
          extractPages: async () => ({
            pageCount: 1,
            pages: [{ pageNumber: 1, text: "", hasImage: true }],
          }),
        },
        admin,
        "imp-ocr",
      ),
    ).rejects.toMatchObject({ code: "OCR_REQUIRED" });
    expect(d.calls.some((c) => c.startsWith("failed:imp-ocr:OCR_REQUIRED"))).toBe(true);
  });

  it("usa OCR injetado quando disponível", async () => {
    const d = extractionDeps();
    const result = await runPdfExtraction(
      {
        ...d,
        extractPages: async () => ({
          pageCount: 1,
          pages: [{ pageNumber: 1, text: "", hasImage: true }],
        }),
        recognizeOcrPage: async () => "QUESTÃO 1\nTexto do OCR\nA) a\nB) b",
      },
      admin,
      "imp-ocr-ok",
    );
    expect(result.extracted).toBe(1);
    expect(d.getRows()[0].method).toBe("OCR");
  });
});
