import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listPublishedExams as queryPublished } from "@/modules/exams/application/queries/list-published-exams";
import { listPublishedExams } from "@/modules/exams/infrastructure/exam-repository";
import Link from "next/link";
import { EmptyState, PageHeader } from "../../_components/ui";
import { Icon } from "../../_components/icons";

export const metadata: Metadata = { title: "Provas disponíveis" };

export default async function StudentHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  const exams = await queryPublished({ listPublished: listPublishedExams }, session);
  return (
    <>
      <PageHeader
        title="Provas disponíveis"
        description="Escolha uma prova publicada para começar ou continuar. Cada prova pode ser feita uma única vez."
      />
      {exams.length === 0 ? (
        <EmptyState
          icon="clipboard"
          title="Nenhuma prova disponível no momento"
          description="Quando a sua instituição publicar um simulado, ele aparece aqui. Volte mais tarde."
        />
      ) : (
        <>
          <p className="hint" role="status">
            {exams.length} {exams.length === 1 ? "prova publicada" : "provas publicadas"}
          </p>
          <div className="card-grid">
            {exams.map((exam) => (
              <Link className="card-link" key={exam.id} href={`/student/exams/${exam.id}`}>
                <div className="card-top">
                  <span className="card-icon">
                    <Icon name="file" size={19} />
                  </span>
                  <span className="badge badge-published">Publicada</span>
                </div>
                <h2>{exam.title}</h2>
                <p className="meta">
                  {exam.year} · {exam.course}
                  {exam.area ? ` · ${exam.area}` : ""} · {exam.questionCount}{" "}
                  {exam.questionCount === 1 ? "questão" : "questões"}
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
