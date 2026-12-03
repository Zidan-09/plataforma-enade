import { PageSkeleton } from "../_components/ui";

/**
 * Suspense do segmento do aluno (leitura de sessão no servidor com
 * cacheComponents ativo).
 */
export default function StudentLoading() {
  return <PageSkeleton cards={2} />;
}
