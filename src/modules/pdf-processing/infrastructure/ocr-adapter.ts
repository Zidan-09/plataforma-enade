import { recognize } from "tesseract.js";

export class OcrUnavailableError extends Error {
  constructor(message = "OCR indisponível: renderização da página não configurada") {
    super(message);
    this.name = "OcrUnavailableError";
  }
}

/**
 * ADR-004: Tesseract.js para páginas/regiões sem texto utilizável.
 * Recebe o PNG da página (a renderização é injetada porque exige
 * canvas dedicado). Idiomas padrão: português + inglês (provas ENADE).
 */
export async function recognizePageImage(
  imagePng: Buffer,
  languages: string[] = ["por", "eng"],
): Promise<string> {
  const { data } = await recognize(imagePng, languages.join("+"));
  return (data.text ?? "").trim();
}

export type PageImageRenderer = (pageNumber: number) => Promise<Buffer>;
