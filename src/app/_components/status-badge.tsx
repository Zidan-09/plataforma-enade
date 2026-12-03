const LABELS: Record<string, string> = {
  DRAFT: "Rascunho",
  PENDING: "Pendente",
  PROCESSING: "Processando",
  REVIEW: "Em revisão",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluída",
  PUBLISHED: "Publicada",
  FAILED: "Falhou",
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase().replace(/[^a-z-]/g, "");
  return (
    <span className={`badge badge-${normalized}`}>
      <span aria-hidden="true">●</span> {LABELS[status] ?? status}
    </span>
  );
}
