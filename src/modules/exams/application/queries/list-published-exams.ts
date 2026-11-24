import { AuthError, AUTH_ERROR_CODES } from "@/modules/identity/domain/errors";
import {
  assertAuthenticated,
  type SessionData,
} from "@/modules/identity/domain/policies";

export type PublishedExamDTO = {
  id: string;
  title: string;
  year: number;
  course: string;
  area: string | null;
  questionCount: number;
  publishedAt: Date | null;
};

export type ListPublishedDeps = {
  listPublished: () => Promise<
    {
      id: string;
      title: string;
      year: number;
      course: string;
      area: string | null;
      publishedAt: Date | null;
      questionCount: number;
    }[]
  >;
};

/**
 * RF08/RN02: lista somente provas PUBLISHED para qualquer perfil
 * autenticado. O DTO nunca carrega alternativas, gabarito ou flags.
 */
export async function listPublishedExams(
  deps: ListPublishedDeps,
  session: SessionData | null,
): Promise<PublishedExamDTO[]> {
  try {
    assertAuthenticated(session);
  } catch {
    throw new AuthError(AUTH_ERROR_CODES.UNAUTHORIZED);
  }
  const rows = await deps.listPublished();
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    year: r.year,
    course: r.course,
    area: r.area,
    questionCount: r.questionCount,
    publishedAt: r.publishedAt,
  }));
}
