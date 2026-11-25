import Link from "next/link";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { logoutAction } from "../(auth)/login/actions";

export type NavItem = { href: string; label: string };

export async function AppHeader({ nav }: { nav: NavItem[] }) {
  const session = await getCurrentSession();
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link className="brand" href={session?.role === "STUDENT" ? "/student" : "/admin"}>
          Plataforma ENADE
          <small>Treino para o Exame Nacional de Desempenho</small>
        </Link>
        <nav className="app-nav" aria-label="Navegação principal">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        {session ? (
          <div className="user-chip">
            <span className="role-tag">{session.role === "ADMIN" ? "Admin" : "Aluno"}</span>
            <form action={logoutAction}>
              <button className="logout-btn" type="submit">
                Sair
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </header>
  );
}
