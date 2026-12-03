import { AppHeader } from "../_components/app-header";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader
        homeHref="/admin"
        nav={[
          { href: "/admin", label: "Início" },
          { href: "/admin/imports", label: "Importações" },
          { href: "/admin/exams", label: "Provas" },
          { href: "/admin/students", label: "Alunos" },
        ]}
      />
      <main className="container" id="conteudo" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
