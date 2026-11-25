import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listPublishedExams as queryPublished } from "@/modules/exams/application/queries/list-published-exams";
import { listPublishedExams } from "@/modules/exams/infrastructure/exam-repository";
import Link from "next/link";

export default async function StudentHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const exams = await queryPublished({ listPublished: listPublishedExams }, session);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Provas disponíveis</h1>
          <p className="lead">Escolha uma prova publicada para começar ou continuar.</p>
        </div>
      </div>
      {exams.length === 0 ? (
        <p className="empty">Nenhuma prova disponível no momento.</p>
      ) : (
        <div className="card-grid">
          {exams.map((exam) => (
            <Link className="card-link" key={exam.id} href={`/student/exams/${exam.id}`}>
              <h2>{exam.title}</h2>
              <p className="meta">
                {exam.year} · {exam.course}
                {exam.area ? ` · ${exam.area}` : ""} · {exam.questionCount}{" "}
                {exam.questionCount === 1 ? "questão" : "questões"}
              </p>
              <span className="cta">Abrir prova →</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
