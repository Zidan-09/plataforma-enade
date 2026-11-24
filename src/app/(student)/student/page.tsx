import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listPublishedExams as queryPublished } from "@/modules/exams/application/queries/list-published-exams";
import { listPublishedExams } from "@/modules/exams/infrastructure/exam-repository";
import { logoutAction } from "../../(auth)/login/actions";

export default async function StudentHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const exams = await queryPublished({ listPublished: listPublishedExams }, session);
  return (
    <main>
      <h1>Provas disponíveis</h1>
      {exams.length === 0 ? <p>Nenhuma prova disponível no momento.</p> : null}
      <ul>
        {exams.map((exam) => (
          <li key={exam.id}>
            <Link href={`/student/exams/${exam.id}`}>
              {exam.title} ({exam.year}, {exam.course}
              {exam.area ? `, ${exam.area}` : ""}) — {exam.questionCount}{" "}
              {exam.questionCount === 1 ? "questão" : "questões"}
            </Link>
          </li>
        ))}
      </ul>
      <form action={logoutAction}>
        <button type="submit">Sair</button>
      </form>
    </main>
  );
}
