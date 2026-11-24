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
