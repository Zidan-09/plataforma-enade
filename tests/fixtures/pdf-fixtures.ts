import { PDFDocument, StandardFonts } from "pdf-lib";

const RED_DOT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Gera PDFs textuais em tempo de teste (sem binários versionados). */
export async function makeTextPdf(linesPerPage: string[][]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of linesPerPage) {
    const page = doc.addPage([600, 800]);
    let y = 750;
    for (const line of lines) {
      page.drawText(line, { x: 50, y, font, size: 12 });
      y -= 18;
    }
  }
  return new Uint8Array(await doc.save());
}

/** Página só com imagem e sem texto (caso digitalizado). */
export async function makeImageOnlyPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const img = await doc.embedPng(RED_DOT_PNG);
  page.drawImage(img, { x: 50, y: 600, width: 200, height: 200 });
  return new Uint8Array(await doc.save());
}

/**
 * Questão textual no topo + figura grande no rodapé (longe do texto).
 * Posições em pontos, origem inferior-esquerda.
 */
export async function makeTextWithFarImagePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([600, 800]);
  let y = 700;
  for (const line of ["QUESTÃO 1", "Enunciado?", "A   a", "B   b"]) {
    page.drawText(line, { x: 50, y, font, size: 12 });
    y -= 18;
  }
  const img = await doc.embedPng(RED_DOT_PNG);
  page.drawImage(img, { x: 50, y: 100, width: 200, height: 200 });
  return new Uint8Array(await doc.save());
}

/**
 * Questão textual envolvida por figura grande (sobreposição real).
 */
export async function makeTextWithNearImagePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([600, 800]);
  let y = 700;
  for (const line of ["QUESTÃO 1", "Enunciado?", "A   a", "B   b"]) {
    page.drawText(line, { x: 50, y, font, size: 12 });
    y -= 18;
  }
  const img = await doc.embedPng(RED_DOT_PNG);
  page.drawImage(img, { x: 40, y: 600, width: 300, height: 150 });
  return new Uint8Array(await doc.save());
}
