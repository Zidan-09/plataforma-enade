import type { PrismaClient } from "@prisma/client";

/**
 * Limpeza total na ordem FK-segura. Uso exclusivo em testes de
 * integração (banco de teste efêmero). Centralizado para não quebrar
 * quando novas tabelas/constraints surgirem (ex.: PB07).
 */
export async function cleanDatabase(db: PrismaClient): Promise<void> {
  await db.session.deleteMany();
  await db.attemptAnswer.deleteMany();
  await db.attempt.deleteMany();
  await db.examSnapshotAlternative.deleteMany();
  await db.examQuestionSnapshot.deleteMany();
  await db.examQuestion.deleteMany();
  await db.alternative.deleteMany();
  await db.question.deleteMany();
  await db.exam.deleteMany();
  await db.userExamCreated.deleteMany();
  await db.extractedQuestion.deleteMany();
  await db.pdfImport.deleteMany();
  await db.user.deleteMany();
}
