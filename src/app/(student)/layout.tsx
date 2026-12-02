import { AppHeader } from "../_components/app-header";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader nav={[{ href: "/student", label: "Provas disponíveis" }]} />
      <div className="container">{children}</div>
    </>
  );
}
