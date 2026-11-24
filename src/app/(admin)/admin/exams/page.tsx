import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { getExams } from "./actions";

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
    <main>
      <h1>Provas</h1>
      <p>
        <Link href="/admin/exams/new">Cadastrar prova a partir de extração</Link>
      </p>
      {exams.length === 0 ? <p>Nenhuma prova cadastrada.</p> : null}
      <ul>
        {exams.map((exam) => (
          <li key={exam.id}>
            <Link href={`/admin/exams/${exam.id}`}>
              {exam.title} ({exam.year}, {exam.course}) — {exam.status}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
