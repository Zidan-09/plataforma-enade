import { AppHeader } from "../_components/app-header";

// Rotas autenticadas lêem cookie+sessão no servidor: sem prerender.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader
        nav={[
          { href: "/admin", label: "Início" },
          { href: "/admin/imports", label: "Importações" },
          { href: "/admin/exams", label: "Provas" },
          { href: "/admin/students", label: "Alunos" },
        ]}
      />
      <div className="container">{children}</div>
    </>
  );
}
