import { PageSkeleton } from "./_components/ui";

/**
 * Suspense da página inicial, que redireciona usuários logados
 * (cacheComponents exige limite de Suspense para leitura de sessão).
 */
export default function RootLoading() {
  return (
    <main className="container">
      <PageSkeleton cards={1} />
    </main>
  );
}
