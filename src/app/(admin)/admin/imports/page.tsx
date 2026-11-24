import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { UploadForm } from "./form";
import { getRecentImports } from "./actions";

export default async function ImportsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  const imports = await getRecentImports();
  return (
    <main>
      <h1>Importar prova (PDF)</h1>
      <p>
        O PDF é lido para extração e descartado após a revisão. Nada é
        guardado em storage permanente.
      </p>
      <UploadForm />
      <h2>Importações recentes</h2>
      <ul>
        {imports.map((imp) => (
          <li key={imp.id}>
            <Link href={`/admin/imports/${imp.id}`}>
              {imp.originalFileName} — {imp.status}
            </Link>
            {imp.pageCount != null ? ` — ${imp.pageCount} páginas` : ""}
            {imp.errorMessage ? ` — ${imp.errorMessage}` : ""}
          </li>
        ))}
      </ul>
    </main>
  );
}
