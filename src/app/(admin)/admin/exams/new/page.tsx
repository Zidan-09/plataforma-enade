import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listRecentImports } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { CreateExamForm } from "./form";

export default async function NewExamPage({
  searchParams,
}: {
  searchParams: Promise<{ importId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const { importId } = await searchParams;

  if (!importId) {
    const imports = await listRecentImports(20);
    const completed = imports.filter((i) => i.status === "COMPLETED");
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Cadastrar prova</h1>
            <p className="lead">Escolha um import com revisão concluída.</p>
          </div>
        </div>
        {completed.length === 0 ? (
          <p className="empty">Nenhum import concluído.</p>
        ) : (
          <div className="stack">
            {completed.map((imp) => (
              <Link className="card-link" key={imp.id} href={`/admin/exams/new?importId=${imp.id}`}>
                <h3>{imp.originalFileName}</h3>
                <span className="cta">Usar este import →</span>
              </Link>
            ))}
          </div>
        )}
      </>
    );
  }

  const rows = await listExtractedByImport(importId);
  const eligible = rows.filter((r) => !r.ignoredReason && r.correctLabel);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Cadastrar prova</h1>
          <p className="lead">Somente questões revisadas e com gabarito entram na prova.</p>
        </div>
      </div>
      {eligible.length === 0 ? (
        <p className="empty">Nenhuma questão com gabarito neste import.</p>
      ) : (
        <section className="card">
          <CreateExamForm
            importId={importId}
            questions={eligible.map((r) => ({
              id: r.id,
              detectedNumber: r.detectedNumber,
              statement: r.detectedStatement ?? "",
              correctLabel: r.correctLabel,
            }))}
          />
        </section>
      )}
    </>
  );
}
