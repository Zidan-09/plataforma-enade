import { PageSkeleton } from "../_components/ui";

/**
 * Suspense do segmento administrativo: as páginas leem a sessão no servidor
 * (cookies), o que exige um limite de Suspense com cacheComponents ativo.
 */
export default function AdminLoading() {
  return <PageSkeleton cards={3} />;
}
