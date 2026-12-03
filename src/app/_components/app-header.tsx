import Link from "next/link";
import { Suspense } from "react";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { logoutAction } from "../(auth)/login/actions";
import { AppNav } from "./app-nav";

export type NavItem = { href: string; label: string };

/**
 * Cabeçalho do layout. Não lê a sessão: a parte do usuário é carregada em
 * um limite de Suspense para não bloquear a navegação do layout compartilhado.
 */
export function AppHeader({ nav, homeHref }: { nav: NavItem[]; homeHref: string }) {
  return (
    <>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" href={homeHref} aria-label="Plataforma ENADE — página inicial">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" focusable="false">
                <path
                  d="M3 9.5 7.5 14 15 4.5"
                  stroke="#fff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>
              Plataforma ENADE
              <small>Treino para o Exame Nacional de Desempenho</small>
            </span>
          </Link>
          <AppNav nav={nav} />
          <Suspense fallback={null}>
            <SessionChip />
          </Suspense>
        </div>
      </header>
    </>
  );
}

async function SessionChip() {
  const session = await getCurrentSession();
  if (!session) return null;
  return (
    <div className="user-chip">
      <span className="role-tag">{session.role === "ADMIN" ? "Admin" : "Aluno"}</span>
      <form action={logoutAction}>
        <button className="logout-btn" type="submit">
          Sair
        </button>
      </form>
    </div>
  );
}
