import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getUserForEdit } from "@/modules/identity/infrastructure/user-repository";
import { ToggleActiveButton, UpdateStudentForm } from "../forms";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const { id } = await params;
  const student = await getUserForEdit(id);
  if (!student || student.role !== "STUDENT") {
    notFound();
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{student.name}</h1>
          <p className="lead">
            {student.email} ·{" "}
            <span className={`badge ${student.active ? "badge-completed" : "badge-failed"}`}>
              {student.active ? "Ativo" : "Inativo"}
            </span>
          </p>
        </div>
        <div className="actions-row">
          <ToggleActiveButton studentId={student.id} active={student.active} name={student.name} />
          <Link className="btn btn-secondary" href="/admin/students">
            Voltar à lista
          </Link>
        </div>
      </div>
      <section className="card" aria-label="Editar aluno">
        <UpdateStudentForm studentId={student.id} initialName={student.name} />
      </section>
    </>
  );
}
