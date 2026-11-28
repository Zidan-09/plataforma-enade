export type ReviewQuestionVM = {
  id: string;
  detectedNumber: number | null;
  statement: string;
  alternatives: { label: string; content: string }[];
  page: number;
  method: string;
  alerts: string[];
  correctLabel: string | null;
};

export type ReviewImportVM = {
  id: string;
  fileName: string;
  status: string;
  pageCount: number | null;
  errorMessage: string | null;
  reviewedAt: Date | null;
  pending: ReviewQuestionVM[];
  ignored: ReviewQuestionVM[];
  answerKey: {
    total: number;
    marked: number;
    missing: number;
    complete: boolean;
    /** Pendentes com alternativas e sem gabarito (discursiva não conta). */
    missingRequired: number;
  };
};

type ExtractedRowLike = {
  id: string;
  detectedNumber: number | null;
  detectedStatement: string | null;
  detectedAlternatives: unknown;
  page: number;
  method: string;
  ignoredReason: string | null;
  alerts: unknown;
  correctLabel?: string | null;
};

type ImportLike = {
  id: string;
  originalFileName: string;
  status: string;
  pageCount: number | null;
  errorMessage: string | null;
  reviewedAt: Date | null;
};

function toAlternatives(value: unknown): { label: string; content: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (a): a is { label: string; content: string } =>
        typeof a === "object" &&
        a !== null &&
        typeof (a as { label: unknown }).label === "string" &&
        typeof (a as { content: unknown }).content === "string",
    )
    .map((a) => ({ label: a.label, content: a.content }));
}

function toAlerts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((a): a is string => typeof a === "string");
}

/**
 * PB04 / RF04: monta o modelo de visualização da revisão a partir dos
 * registros persistidos. Questões IGNORED (ADR-006) são sempre
 * segregadas e nunca misturadas às pendentes de aprovação.
 */
export function toReviewViewModel(
  imp: ImportLike,
  rows: ExtractedRowLike[],
): ReviewImportVM {
  const pending: ReviewQuestionVM[] = [];
  const ignored: ReviewQuestionVM[] = [];
  for (const row of rows) {
    const vm: ReviewQuestionVM = {
      id: row.id,
      detectedNumber: row.detectedNumber,
      statement: row.detectedStatement ?? "",
      alternatives: toAlternatives(row.detectedAlternatives),
      page: row.page,
      method: row.method,
      alerts: toAlerts(row.alerts),
      correctLabel: row.correctLabel ?? null,
    };
    if (row.ignoredReason) {
      ignored.push(vm);
    } else {
      pending.push(vm);
    }
  }
  const marked = pending.filter((q) => q.correctLabel).length;
  const missingRequired = pending.filter(
    (q) => q.alternatives.length > 0 && !q.correctLabel,
  ).length;
  return {
    id: imp.id,
    fileName: imp.originalFileName,
    status: imp.status,
    pageCount: imp.pageCount,
    errorMessage: imp.errorMessage,
    reviewedAt: imp.reviewedAt,
    pending,
    ignored,
    answerKey: {
      total: pending.length,
      marked,
      missing: pending.length - marked,
      complete: pending.length > 0 && marked === pending.length,
      missingRequired,
    },
  };
}
