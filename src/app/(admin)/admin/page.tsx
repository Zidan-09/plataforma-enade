import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { PageHeader } from "../../_components/ui";
import { Icon, type IconName } from "../../_components/icons";

export const metadata: Metadata = { title: "Painel do administrador" };

const CARDS: { href: string; icon: IconName; title: string; description: string; cta: string }[] = [
  {
    href: "/admin/imports",
    icon: "upload",
    title: "Importar prova",
    description: "Envie um PDF, acompanhe a extração, corrija questões e defina o gabarito.",
    cta: "Abrir importações",
  },
  {
    href: "/admin/exams",
    icon: "clipboard",
    title: "Gerenciar provas",
    description: "Cadastre provas a partir das extrações, revise e publique para os alunos.",
    cta: "Abrir provas",
  },
  {
    href: "/admin/students",
    icon: "graduation",
    title: "Gerenciar alunos",
    description: "Cadastre alunos, redefina senhas e controle o acesso à plataforma.",
    cta: "Abrir alunos",
  },
];

export default async function AdminHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  return (
    <>
      <PageHeader
        title="Painel do administrador"
        description="Importe PDFs do ENADE, revise a extração e monte as provas para os alunos."
      />
      <div className="card-grid">
        {CARDS.map((card) => (
          <Link className="card-link" key={card.href} href={card.href}>
            <span className="card-icon">
              <Icon name={card.icon} size={19} />
            </span>
            <h2>{card.title}</h2>
            <p className="meta">{card.description}</p>
            <span className="cta">
              {card.cta} <Icon name="arrowRight" size={15} />
            </span>
          </Link>
        ))}
      </div>
      <section className="card" aria-labelledby="flow-title">
        <div className="section-head mb-14">
          <h2 className="section-title" id="flow-title">
            Fluxo recomendado
          </h2>
        </div>
        <ol className="steps">
          <li>
            <strong>Importe o PDF</strong>
            Extração automática de enunciado, número e alternativas.
          </li>
          <li>
            <strong>Revise e defina o gabarito</strong>
            Corrija o texto e marque a alternativa correta de cada questão.
          </li>
          <li>
            <strong>Monte e publique a prova</strong>
            Selecione questões revisadas e libere para os alunos.
          </li>
        </ol>
      </section>
    </>
  );
}
