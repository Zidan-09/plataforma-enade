import { AppHeader } from "../_components/app-header";

// Rotas autenticadas lêem cookie+sessão no servidor: sem prerender.
export const dynamic = "force-dynamic";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader nav={[{ href: "/student", label: "Provas disponíveis" }]} />
      <div className="container">{children}</div>
    </>
  );
}
