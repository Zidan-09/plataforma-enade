import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import {
  assertMutable,
  assertTransition,
  validatePublishable,
  EXAM_ERROR_CODES,
  ExamError,
  type ExamStatus,
} from "../../domain/exam";

export type ExamLifecycleDeps = {
  findExamById: (id: string) => Promise<{ id: string; status: string } | null>;
  loadExamForPublish: (id: string) => Promise<{
    id: string;
    title: string;
    year: number;
    course: string;
    status: string;
    questions: {
      position: number;
      snapshot: {
        statement: string;
        alternatives: { label: string; content: string; isCorrect: boolean }[];
      } | null;
    }[];
  } | null>;
  transitionStatus: (id: string, from: ExamStatus, to: ExamStatus) => Promise<boolean>;
  updateMetadata: (
    id: string,
    input: {
      title?: string;
      year?: number;
      course?: string;
      area?: string | null;
      showAnswerKeyAfterSubmission?: boolean;
      showPerformanceAfterSubmission?: boolean;
    },
  ) => Promise<void>;
};

async function requireAdmin(session: SessionData | null): Promise<void> {
  try {
    assertAdmin(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.FORBIDDEN);
  }
}

async function loadMutable(deps: ExamLifecycleDeps, id: string) {
  const exam = await deps.findExamById(id);
  if (!exam) throw new ExamError(EXAM_ERROR_CODES.INVALID_TRANSITION, "prova não encontrada");
  assertMutable(exam.status as ExamStatus);
  return exam;
}

/** DRAFT→REVIEW: envia a prova para revisão final antes de publicar. */
export async function submitExamForReview(
  deps: ExamLifecycleDeps,
  session: SessionData | null,
  examId: string,
): Promise<void> {
  await requireAdmin(session);
  const exam = await deps.findExamById(examId);
  if (!exam) throw new ExamError(EXAM_ERROR_CODES.INVALID_TRANSITION, "prova não encontrada");
  assertTransition(exam.status as ExamStatus, "REVIEW");
  const ok = await deps.transitionStatus(examId, "DRAFT", "REVIEW");
  if (!ok) throw new ExamError(EXAM_ERROR_CODES.PUBLISH_CONFLICT, "prova alterada por outra operação");
}

/** REVIEW→DRAFT: devolve para ajuste. */
export async function returnExamToDraft(
  deps: ExamLifecycleDeps,
  session: SessionData | null,
  examId: string,
): Promise<void> {
  await requireAdmin(session);
  const exam = await deps.findExamById(examId);
  if (!exam) throw new ExamError(EXAM_ERROR_CODES.INVALID_TRANSITION, "prova não encontrada");
  assertTransition(exam.status as ExamStatus, "DRAFT");
  const ok = await deps.transitionStatus(examId, "REVIEW", "DRAFT");
  if (!ok) throw new ExamError(EXAM_ERROR_CODES.PUBLISH_CONFLICT, "prova alterada por outra operação");
}

/**
 * REVIEW→PUBLISHED (RN01): revalida o snapshot congelado e publica
 * atomicamente. Segunda chamada não republica (conflito explícito).
 */
export async function publishExam(
  deps: ExamLifecycleDeps,
  session: SessionData | null,
  examId: string,
): Promise<void> {
  await requireAdmin(session);
  const exam = await deps.loadExamForPublish(examId);
  if (!exam) throw new ExamError(EXAM_ERROR_CODES.INVALID_TRANSITION, "prova não encontrada");
  assertTransition(exam.status as ExamStatus, "PUBLISHED");
  validatePublishable({
    title: exam.title,
    year: exam.year,
    course: exam.course,
    questions: exam.questions.map((q) => {
      if (!q.snapshot) {
        throw new ExamError(EXAM_ERROR_CODES.NO_QUESTIONS, "snapshot ausente");
      }
      return {
        position: q.position,
        statement: q.snapshot.statement,
        alternatives: q.snapshot.alternatives,
      };
    }),
  });
  const ok = await deps.transitionStatus(examId, "REVIEW", "PUBLISHED");
  if (!ok) throw new ExamError(EXAM_ERROR_CODES.PUBLISH_CONFLICT, "prova alterada por outra operação");
}

/** PUBLISHED→UNAVAILABLE: retira de disponibilidade (único caminho pós-publicação). */
export async function unpublishExam(
  deps: ExamLifecycleDeps,
  session: SessionData | null,
  examId: string,
): Promise<void> {
  await requireAdmin(session);
  const exam = await deps.findExamById(examId);
  if (!exam) throw new ExamError(EXAM_ERROR_CODES.INVALID_TRANSITION, "prova não encontrada");
  assertTransition(exam.status as ExamStatus, "UNAVAILABLE");
  const ok = await deps.transitionStatus(examId, "PUBLISHED", "UNAVAILABLE");
  if (!ok) throw new ExamError(EXAM_ERROR_CODES.PUBLISH_CONFLICT, "prova alterada por outra operação");
}

/** Metadados/flags editáveis apenas fora de PUBLISHED. */
export async function updateExam(
  deps: ExamLifecycleDeps,
  session: SessionData | null,
  examId: string,
  input: {
    title?: string;
    year?: number;
    course?: string;
    area?: string | null;
    showAnswerKeyAfterSubmission?: boolean;
    showPerformanceAfterSubmission?: boolean;
  },
): Promise<void> {
  await requireAdmin(session);
  await loadMutable(deps, examId);
  if (
    (input.title != null && !input.title.trim()) ||
    (input.course != null && !input.course.trim()) ||
    (input.year != null && (!Number.isInteger(input.year) || input.year < 1900 || input.year > 2100))
  ) {
    throw new ExamError(EXAM_ERROR_CODES.INVALID_METADATA, "metadados inválidos");
  }
  await deps.updateMetadata(examId, input);
}
