import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { listRecentImports } from "@/modules/pdf-processing/infrastructure/pdf-import-repository";
import { listExtractedByImport } from "@/modules/pdf-processing/infrastructure/extracted-question-repository";
import { CreateExamForm } from "./form";
import { EmptyState, PageHeader } from "../../../../_components/ui";

export const metadata: Metadata = { title: "Nova prova" };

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
        <PageHeader
          title="Cadastrar prova"
          description="Marque um ou mais imports com revisão concluída. As questões entram agrupadas por import."
          breadcrumb={[
            { label: "Início", href: "/admin" },
            { label: "Provas", href: "/admin/exams" },
            { label: "Nova prova" },
          ]}
        />
        {completed.length === 0 ? (
          <EmptyState
            icon="inbox"
            title="Nenhum import concluído"
            description="Conclua a revisão de ao menos uma importação antes de montar uma prova."
            action={
              <Link className="btn btn-secondary" href="/admin/imports">
                Ir para importações
              </Link>
            }
          />
        ) : (
          <form method="GET" aria-label="Escolher imports para a prova">
            <fieldset className="field-group">
              <legend>Imports com revisão concluída</legend>
              <div className="stack">
                {completed.map((imp) => (
                  <label className="check-row" key={imp.id}>
                    <input type="checkbox" name="importId" value={imp.id} />
                    <span>{imp.originalFileName}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                Continuar com selecionados
              </button>
              <span className="hint">Selecione ao menos um import.</span>
            </div>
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
      <PageHeader
        title="Cadastrar prova"
        description="Somente questões revisadas e com gabarito entram na prova. Desmarque as que devem ficar de fora."
        breadcrumb={[
          { label: "Início", href: "/admin" },
          { label: "Provas", href: "/admin/exams" },
          { label: "Nova prova" },
        ]}
        actions={
          <Link className="btn btn-secondary" href="/admin/exams/new">
            Trocar imports
          </Link>
        }
      />
      {total === 0 ? (
        <EmptyState
          icon="search"
          title="Nenhuma questão com gabarito nestes imports"
          description="Volte e escolha outros imports com revisão concluída."
          action={
            <Link className="btn btn-secondary" href="/admin/exams/new">
              Trocar imports
            </Link>
          }
        />
      ) : (
        <section className="card" aria-label="Dados e questões da nova prova">
          <CreateExamForm groups={groups} />
        </section>
      )}
    </>
  );
}
