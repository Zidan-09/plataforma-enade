import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getExams } from "./actions";
import { StatusBadge } from "../../../_components/status-badge";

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
      <div className="page-head">
        <div>
          <h1>Provas</h1>
          <p className="lead">Monte, revise e publique provas para os alunos.</p>
        </div>
        <Link className="btn btn-primary" href="/admin/exams/new">
          Cadastrar prova
        </Link>
      </div>
      {exams.length === 0 ? (
        <p className="empty">Nenhuma prova cadastrada.</p>
      ) : (
        <div className="stack">
          {exams.map((exam) => (
            <Link className="card-link" key={exam.id} href={`/admin/exams/${exam.id}`}>
              <h3>{exam.title}</h3>
              <p className="meta">
                <StatusBadge status={exam.status} /> · {exam.year} · {exam.course}
              </p>
              <span className="cta">Abrir prova →</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
