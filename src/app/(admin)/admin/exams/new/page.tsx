import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listRecentImports } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { CreateExamForm } from "./form";

export default async function NewExamPage({
  searchParams,
}: {
  searchParams: Promise<{ importId?: string | string[] }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const { importId } = await searchParams;
  const importIds = (Array.isArray(importId) ? importId : importId ? [importId] : []).filter(Boolean);

  if (importIds.length === 0) {
    const imports = await listRecentImports(20);
    const completed = imports.filter((i) => i.status === "COMPLETED");
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Cadastrar prova</h1>
            <p className="lead">
              Marque um ou mais imports com revisão concluída. As questões
              entram agrupadas por import.
            </p>
          </div>
        </div>
        {completed.length === 0 ? (
          <p className="empty">Nenhum import concluído.</p>
        ) : (
          <form method="GET">
            <div className="stack">
              {completed.map((imp) => (
                <label className="check-row" key={imp.id}>
                  <input type="checkbox" name="importId" value={imp.id} />
                  <span>{imp.originalFileName}</span>
                </label>
              ))}
            </div>
            <button className="btn btn-primary" type="submit" style={{ marginTop: 12 }}>
              Continuar com selecionados
            </button>
          </form>
        )}
      </>
    );
  }

  const allImports = await listRecentImports(100);
  const toAlternatives = (value: unknown): { label: string; content: string }[] => {
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (a): a is { label: string; content: string } =>
          typeof a === "object" &&
          a !== null &&
          typeof (a as { label: unknown }).label === "string" &&
          typeof (a as { content: unknown }).content === "string",
      )
      .map((a) => ({ label: a.label, content: a.content }));
  };
  const groups: {
    importId: string;
    fileName: string;
    questions: {
      id: string;
      detectedNumber: number | null;
      statement: string;
      correctLabel: string | null;
      alternatives: { label: string; content: string }[];
    }[];
  }[] = [];
  for (const iid of importIds) {
    const imp = allImports.find((i) => i.id === iid && i.status === "COMPLETED");
    if (!imp) continue;
    const rows = await listExtractedByImport(iid);
    const eligible = rows.filter((r) => !r.ignoredReason && r.correctLabel);
    groups.push({
      importId: iid,
      fileName: imp.originalFileName,
      questions: eligible.map((r) => ({
        id: r.id,
        detectedNumber: r.detectedNumber,
        statement: r.detectedStatement ?? "",
        correctLabel: r.correctLabel,
        alternatives: toAlternatives(r.detectedAlternatives),
      })),
    });
  }
  const total = groups.reduce((n, g) => n + g.questions.length, 0);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Cadastrar prova</h1>
          <p className="lead">
            Somente questões revisadas e com gabarito entram na prova.
            Desmarque as que devem ficar de fora.
          </p>
        </div>
        <Link className="btn btn-secondary" href="/admin/exams/new">
          Trocar imports
        </Link>
      </div>
      {total === 0 ? (
        <p className="empty">Nenhuma questão com gabarito nestes imports.</p>
      ) : (
        <section className="card">
          <CreateExamForm groups={groups} />
        </section>
      )}
    </>
  );
}
