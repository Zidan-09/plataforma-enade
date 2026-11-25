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
  return <span className={`badge badge-${status.toLowerCase()}`}>{LABELS[status] ?? status}</span>;
}
