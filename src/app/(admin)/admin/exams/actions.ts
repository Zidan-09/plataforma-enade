"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError } from "@/modules/identity/domain/errors";
import { assertAdmin, type SessionData } from "@/modules/identity/domain/policies";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { ExamError } from "@/modules/exams/domain/exam";
import { createExamFromSelection } from "@/modules/exams/application/use-cases/create-exam-from-selection";
import {
  publishExam,
  returnExamToDraft,
  submitExamForReview,
  unpublishExam,
  updateExam,
} from "@/modules/exams/application/use-cases/exam-lifecycle";
import {
  createExamFull,
  findExamById,
  listExams,
  loadExamForPublish,
  transitionExamStatus,
  updateExamMetadata,
} from "@/modules/exams/infrastructure/exam-repository";
import { findExtractedByIds } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { findImportById } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";

export type ExamActionState = { error: string | null; ok: boolean };

const FORBIDDEN_MSG = "Acesso restrito ao administrador.";

function toMessage(err: unknown): string {
  if (err instanceof ExamError || err instanceof AuthError) {
    return err instanceof ExamError ? err.message : FORBIDDEN_MSG;
  }
  return "Falha temporária. Tente novamente.";
}

const lifecycleDeps = {
  findExamById,
  loadExamForPublish,
  transitionStatus: transitionExamStatus,
  updateMetadata: updateExamMetadata,
};

export async function getExams() {
  const session = await getCurrentSession();
  assertAdmin(session);
  return listExams();
}

/**
 * RF07: cria prova DRAFT da seleção manual (checkboxes do form).
 */
export async function createExamAction(
  _prev: ExamActionState,
  formData: FormData,
): Promise<ExamActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  const extractedIds = formData.getAll("extractedIds").map(String);
  const year = Number(formData.get("year"));
  try {
    const created = await createExamFromSelection(
      { findExtractedByIds, findImportById, createExamFull },
      session,
      session.userId,
      {
        title: String(formData.get("title") ?? ""),
        year,
        course: String(formData.get("course") ?? ""),
        area: String(formData.get("area") ?? "") || undefined,
        showAnswerKeyAfterSubmission: formData.get("showAnswerKey") === "on",
        showPerformanceAfterSubmission: formData.get("showPerformance") === "on",
        extractedIds,
      },
    );
    redirect(`/admin/exams/${created.id}`);
  } catch (err) {
    if (err instanceof Error && "digest" in err) throw err; // redirect
    return { error: toMessage(err), ok: false };
  }
}

async function lifecycle(
  examId: string,
  fn: (s: SessionData) => Promise<void>,
): Promise<ExamActionState> {
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  try {
    await fn(session);
  } catch (err) {
    return { error: toMessage(err), ok: false };
  }
  revalidatePath("/admin/exams");
  revalidatePath(`/admin/exams/${examId}`);
  return { error: null, ok: true };
}

export async function submitExamAction(examId: string, _prev: ExamActionState) {
  void _prev;
  return lifecycle(examId, (s) => submitExamForReview(lifecycleDeps, s, examId));
}

export async function returnExamAction(examId: string, _prev: ExamActionState) {
  void _prev;
  return lifecycle(examId, (s) => returnExamToDraft(lifecycleDeps, s, examId));
}

export async function publishExamAction(examId: string, _prev: ExamActionState) {
  void _prev;
  return lifecycle(examId, (s) => publishExam(lifecycleDeps, s, examId));
}

export async function unpublishExamAction(examId: string, _prev: ExamActionState) {
  void _prev;
  return lifecycle(examId, (s) => unpublishExam(lifecycleDeps, s, examId));
}

export async function updateExamAction(
  examId: string,
  _prev: ExamActionState,
  formData: FormData,
): Promise<ExamActionState> {
  void _prev;
  const session = await getCurrentSession();
  try {
    assertAdmin(session);
  } catch {
    return { error: FORBIDDEN_MSG, ok: false };
  }
  const yearRaw = String(formData.get("year") ?? "");
  try {
    await updateExam(lifecycleDeps, session, examId, {
      title: String(formData.get("title") ?? ""),
      year: yearRaw ? Number(yearRaw) : undefined,
      course: String(formData.get("course") ?? ""),
      area: String(formData.get("area") ?? "") || null,
      showAnswerKeyAfterSubmission: formData.get("showAnswerKey") === "on",
      showPerformanceAfterSubmission: formData.get("showPerformance") === "on",
    });
  } catch (err) {
    return { error: toMessage(err), ok: false };
  }
  revalidatePath(`/admin/exams/${examId}`);
  return { error: null, ok: true };
}
