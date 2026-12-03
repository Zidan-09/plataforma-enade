import { AppHeader } from "../_components/app-header";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader homeHref="/student" nav={[{ href: "/student", label: "Provas disponíveis" }]} />
      <main className="container" id="conteudo" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
