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
      <main>
        <h1>Cadastrar prova — escolher import concluído</h1>
        {completed.length === 0 ? <p>Nenhum import concluído.</p> : null}
        <ul>
          {completed.map((imp) => (
            <li key={imp.id}>
              <Link href={`/admin/exams/new?importId=${imp.id}`}>
                {imp.originalFileName}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  const rows = await listExtractedByImport(importId);
  const eligible = rows.filter((r) => !r.ignoredReason && r.correctLabel);
  return (
    <main>
      <h1>Cadastrar prova</h1>
      {eligible.length === 0 ? (
        <p>Nenhuma questão com gabarito neste import (PB06).</p>
      ) : (
        <CreateExamForm
          importId={importId}
          questions={eligible.map((r) => ({
            id: r.id,
            detectedNumber: r.detectedNumber,
            statement: r.detectedStatement ?? "",
            correctLabel: r.correctLabel,
          }))}
        />
      )}
    </main>
  );
}
