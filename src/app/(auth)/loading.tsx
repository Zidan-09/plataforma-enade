import { PageSkeleton } from "../_components/ui";

/**
 * Suspense do login: a página lê a sessão para redirecionar usuários
 * já autenticados (cacheComponents exige limite de Suspense).
 */
export default function AuthLoading() {
  return (
    <main className="container">
      <PageSkeleton cards={1} />
    </main>
  );
}
