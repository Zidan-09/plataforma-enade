import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getUserForEdit } from "@/modules/identity/infrastructure/user-repository";
import { PageHeader } from "../../../../_components/ui";
import { ToggleActiveButton, UpdateStudentForm } from "../forms";

export const metadata: Metadata = { title: "Editar aluno" };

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
      <PageHeader
        title={student.name}
        description={`${student.email} · ${student.active ? "Ativo" : "Inativo"}`}
        breadcrumb={[
          { label: "Início", href: "/admin" },
          { label: "Alunos", href: "/admin/students" },
          { label: student.name },
        ]}
        actions={<ToggleActiveButton studentId={student.id} active={student.active} name={student.name} />}
      />
      <section className="card" aria-labelledby="edit-student-title">
        <h2 className="section-title mb-14" id="edit-student-title">
          Dados do aluno
        </h2>
        <UpdateStudentForm studentId={student.id} initialName={student.name} />
      </section>
    </>
  );
}
