import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getStudents } from "./actions";
import { CreateStudentForm, ToggleActiveButton } from "./forms";
import { EmptyState, PageHeader } from "../../../_components/ui";
import { Icon } from "../../../_components/icons";

export const metadata: Metadata = { title: "Alunos" };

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
      <PageHeader
        title="Alunos"
        description="Cadastre alunos com senha inicial. A senha é repassada fora do sistema; o aluno não pode trocá-la."
        breadcrumb={[{ label: "Início", href: "/admin" }, { label: "Alunos" }]}
      />
      <section className="card" aria-label="Cadastrar aluno">
        <CreateStudentForm />
      </section>
      <div className="section-head stack-section">
        <h2 className="section-title">Cadastrados ({students.length})</h2>
      </div>
      {students.length === 0 ? (
        <EmptyState
          icon="graduation"
          title="Nenhum aluno cadastrado"
          description="Use o formulário acima para cadastrar o primeiro aluno da plataforma."
        />
      ) : (
        <div className="stack">
          {students.map((s) => (
            <article className="card card-row" key={s.id}>
              <Link className="card-link-plain" href={`/admin/students/${s.id}`}>
                <h3>{s.name}</h3>
                <p className="meta meta-row">
                  <span>{s.email}</span>
                  <span className={`badge ${s.active ? "badge-completed" : "badge-failed"}`}>
                    {s.active ? "Ativo" : "Inativo"}
                  </span>
                </p>
                <span className="cta">
                  Editar <Icon name="arrowRight" size={15} />
                </span>
              </Link>
              <div className="row-actions">
                <ToggleActiveButton studentId={s.id} active={s.active} name={s.name} />
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
