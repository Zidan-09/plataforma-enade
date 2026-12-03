import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumb?: { label: string; href?: string }[];
}) {
  return (
    <div className="page-head">
      <div>
        {breadcrumb && breadcrumb.length > 0 ? (
          <ol className="breadcrumbs" aria-label="Caminho de navegação">
            {breadcrumb.map((crumb) => (
              <li key={crumb.label}>
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        ) : null}
        <h1>{title}</h1>
        {description ? <p className="lead">{description}</p> : null}
      </div>
      {actions ? <div className="actions-row">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty" role="status">
      <span className="empty-illustration">
        <Icon name={icon} size={26} />
      </span>
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
      {action ? <div className="actions-row">{action}</div> : null}
    </div>
  );
}

export function Stat({
  value,
  label,
}: {
  value: ReactNode;
  label: string;
}) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

/**
 * Esqueleto exibido enquanto a página autenticada carrega no servidor
 * (loading.tsx). Mantém a estrutura do conteúdo para evitar salto de layout.
 */
export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="skeleton-page" role="status" aria-live="polite">
      <span className="visually-hidden">Carregando conteúdo</span>
      <span className="skeleton skeleton-title" aria-hidden="true" />
      <span className="skeleton skeleton-line" aria-hidden="true" />
      <div className="stack" aria-hidden="true">
        {Array.from({ length: cards }, (_, i) => (
          <div className="skeleton-card" key={i}>
            <span className="skeleton skeleton-wide" />
            <span className="skeleton skeleton-narrow" />
          </div>
        ))}
      </div>
    </div>
  );
}
