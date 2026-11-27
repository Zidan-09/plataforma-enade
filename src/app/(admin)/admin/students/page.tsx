import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getStudents } from "./actions";
import { CreateStudentForm, ToggleActiveButton } from "./forms";

export default async function StudentsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const students = await getStudents();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Alunos</h1>
          <p className="lead">
            Cadastre alunos com senha inicial (repasse fora do sistema —
            não há troca de senha pelo aluno).
          </p>
        </div>
      </div>
      <section className="card" aria-label="Cadastrar aluno">
        <CreateStudentForm />
      </section>
      <h2>Cadastrados ({students.length})</h2>
      {students.length === 0 ? (
        <p className="empty">Nenhum aluno cadastrado.</p>
      ) : (
        <div className="stack">
          {students.map((s) => (
            <article className="card card-row" key={s.id}>
              <Link className="card-link-plain" href={`/admin/students/${s.id}`}>
                <h3>{s.name}</h3>
                <p className="meta">
                  {s.email} ·{" "}
                  <span className={`badge ${s.active ? "badge-completed" : "badge-failed"}`}>
                    {s.active ? "Ativo" : "Inativo"}
                  </span>
                </p>
                <span className="cta">Editar →</span>
              </Link>
              <ToggleActiveButton studentId={s.id} active={s.active} name={s.name} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
