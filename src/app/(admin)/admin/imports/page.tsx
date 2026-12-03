import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { UploadForm } from "./form";
import { DeleteImportButton } from "./delete-import-button";
import { getRecentImports } from "./actions";
import { StatusBadge } from "../../../_components/status-badge";
import { EmptyState, PageHeader } from "../../../_components/ui";
import { Icon } from "../../../_components/icons";

export const metadata: Metadata = { title: "Importações" };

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
      <PageHeader
        title="Importar prova (PDF)"
        description="O PDF é lido para extração e descartado após a revisão. Nada é guardado em storage permanente."
        breadcrumb={[{ label: "Início", href: "/admin" }, { label: "Importações" }]}
      />
      <section className="card" aria-labelledby="new-upload-title">
        <h2 className="section-title mb-14" id="new-upload-title">
          Novo envio
        </h2>
        <UploadForm />
      </section>
      <div className="section-head">
        <h2 className="section-title">Importações recentes</h2>
        {imports.length > 0 ? (
          <span className="hint" role="status">
            {imports.length} {imports.length === 1 ? "registro" : "registros"}
          </span>
        ) : null}
      </div>
      {imports.length === 0 ? (
        <EmptyState
          icon="upload"
          title="Nenhuma importação ainda"
          description="Envie o primeiro PDF acima para iniciar a extração automática de questões."
        />
      ) : (
        <div className="stack">
          {imports.map((imp) => (
            <article className="card card-row" key={imp.id}>
              <Link className="card-link-plain" href={`/admin/imports/${imp.id}`}>
                <h3>{imp.originalFileName}</h3>
                <p className="meta meta-row">
                  <StatusBadge status={imp.status} />
                  <span>
                    {imp.pageCount != null ? `${imp.pageCount} páginas` : null}
                    {imp.errorMessage ? ` · ${imp.errorMessage}` : ""}
                  </span>
                </p>
                <span className="cta">
                  Abrir revisão <Icon name="arrowRight" size={15} />
                </span>
              </Link>
              <div className="row-actions">
                <DeleteImportButton importId={imp.id} fileName={imp.originalFileName} />
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
