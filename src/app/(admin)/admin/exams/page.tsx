import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getExams } from "./actions";
import { StatusBadge } from "../../../_components/status-badge";
import { EmptyState, PageHeader } from "../../../_components/ui";
import { Icon } from "../../../_components/icons";

export const metadata: Metadata = { title: "Provas" };

export default async function ExamsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const exams = await getExams();
  return (
    <>
      <PageHeader
        title="Provas"
        description="Monte, revise e publique provas para os alunos."
        breadcrumb={[{ label: "Início", href: "/admin" }, { label: "Provas" }]}
        actions={
          <Link className="btn btn-primary" href="/admin/exams/new">
            + Cadastrar prova
          </Link>
        }
      />
      {exams.length === 0 ? (
        <EmptyState
          icon="clipboard"
          title="Nenhuma prova cadastrada"
          description="Cadastre uma prova a partir de imports com revisão concluída e gabarito definido."
          action={
            <Link className="btn btn-primary" href="/admin/exams/new">
              Cadastrar prova
            </Link>
          }
        />
      ) : (
        <>
          <p className="hint" role="status">
            {exams.length} {exams.length === 1 ? "prova" : "provas"}
          </p>
          <div className="stack">
            {exams.map((exam) => (
              <Link className="card-link" key={exam.id} href={`/admin/exams/${exam.id}`}>
                <div className="card-top">
                  <h3>{exam.title}</h3>
                  <StatusBadge status={exam.status} />
                </div>
                <p className="meta">
                  {exam.year} · {exam.course}
                </p>
                <span className="cta">
                  Abrir prova <Icon name="arrowRight" size={15} />
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
