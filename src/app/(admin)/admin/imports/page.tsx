import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { UploadForm } from "./form";
import { DeleteImportButton } from "./delete-import-button";
import { getRecentImports } from "./actions";
import { StatusBadge } from "../../../_components/status-badge";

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
    <>
      <div className="page-head">
        <div>
          <h1>Importar prova (PDF)</h1>
          <p className="lead">
            O PDF é lido para extração e descartado após a revisão. Nada é
            guardado em storage permanente.
          </p>
        </div>
      </div>
      <section className="card" aria-label="Enviar PDF">
        <UploadForm />
      </section>
      <h2>Importações recentes</h2>
      {imports.length === 0 ? (
        <p className="empty">Nenhuma importação ainda. Envie o primeiro PDF acima.</p>
      ) : (
        <div className="stack">
          {imports.map((imp) => (
            <article className="card card-row" key={imp.id}>
              <DeleteImportButton importId={imp.id} fileName={imp.originalFileName} />
              <Link className="card-link-plain" href={`/admin/imports/${imp.id}`}>
                <h3>{imp.originalFileName}</h3>
                <p className="meta">
                  <StatusBadge status={imp.status} />
                  {imp.pageCount != null ? ` · ${imp.pageCount} páginas` : ""}
                  {imp.errorMessage ? ` · ${imp.errorMessage}` : ""}
                </p>
                <span className="cta">Abrir revisão →</span>
              </Link>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
