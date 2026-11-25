import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";

export default async function AdminHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Painel do administrador</h1>
          <p className="lead">
            Importe PDFs do ENADE, revise a extração e monte as provas para os alunos.
          </p>
        </div>
      </div>
      <div className="card-grid">
        <Link className="card-link" href="/admin/imports">
          <h2>Importar prova</h2>
          <p className="meta">
            Envie um PDF, acompanhe a extração, corrija questões e defina o gabarito.
          </p>
          <span className="cta">Abrir importações →</span>
        </Link>
        <Link className="card-link" href="/admin/exams">
          <h2>Gerenciar provas</h2>
          <p className="meta">
            Cadastre provas a partir das extrações, revise e publique para os alunos.
          </p>
          <span className="cta">Abrir provas →</span>
        </Link>
      </div>
    </>
  );
}
