export type ExamStatus = "DRAFT" | "REVIEW" | "PUBLISHED" | "UNAVAILABLE";

export type CreateExamInput = {
  title: string;
  year: number;
  course: string;
  area?: string;
  showAnswerKeyAfterSubmission: boolean;
  showPerformanceAfterSubmission: boolean;
  /** Seleção manual: ids das extraídas (mesmo import, com gabarito). */
  extractedIds: string[];
};

export type UpdateExamInput = {
  title?: string;
  year?: number;
  course?: string;
  area?: string | null;
  showAnswerKeyAfterSubmission?: boolean;
  showPerformanceAfterSubmission?: boolean;
};
