import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { Icon, type IconName } from "./_components/icons";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "book",
    title: "Questões reais revisadas",
    text: "Extração de PDFs oficiais com revisão humana e gabarito conferido antes de publicar.",
  },
  {
    icon: "target",
    title: "Simulado fiel à prova",
    text: "Navegue questão a questão, salve respostas e finalize quando estiver pronto.",
  },
  {
    icon: "chart",
    title: "Desempenho imediato",
    text: "Veja nota e gabarito após a entrega, conforme a configuração de cada avaliação.",
  },
];

const STEPS: { title: string; text: string }[] = [
  {
    title: "Acesse com seu e-mail",
    text: "Sua instituição cadastra alunos com senha inicial segura.",
  },
  {
    title: "Escolha uma prova publicada",
    text: "Cada prova pode ser realizada uma única vez.",
  },
  {
    title: "Responda e finalize",
    text: "Confira o gabarito e o desempenho liberados pela banca.",
  },
];

export default async function Home() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/student");
  }
  return (
    <>
      <main className="container" id="conteudo">
        <div className="hero">
          <span className="hero-eyebrow">Simulados a partir de provas reais</span>
          <h1>
            Treine para o <span>ENADE</span> com questões oficiais
          </h1>
          <p>
            Resolva provas de edições anteriores, acompanhe seu desempenho e
            confira o gabarito ao finalizar cada simulado — uma tentativa por
            prova, como no dia do exame.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/login">
              Entrar na plataforma
            </Link>
          </div>
          <ul className="feature-grid" aria-label="Recursos da plataforma">
            {FEATURES.map((feature) => (
              <li className="feature-card" key={feature.title}>
                <span className="card-icon">
                  <Icon name={feature.icon} size={19} />
                </span>
                <h2>{feature.title}</h2>
                <p>{feature.text}</p>
              </li>
            ))}
          </ul>
          <ol className="steps" aria-label="Como funciona">
            {STEPS.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                {step.text}
              </li>
            ))}
          </ol>
        </div>
      </main>
      <footer className="site-footer">
        Plataforma de simulados ENADE — treino a partir de provas anteriores.
      </footer>
    </>
  );
}
