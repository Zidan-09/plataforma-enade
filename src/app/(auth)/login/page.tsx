import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { Icon } from "../../_components/icons";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/student");
  }
  return (
    <main className="auth-wrap" id="conteudo">
      <div className="auth-card">
        <Link className="auth-back" href="/">
          <Icon name="arrowLeft" size={15} /> Voltar ao início
        </Link>
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 18 18" fill="none" focusable="false">
              <path
                d="M3 9.5 7.5 14 15 4.5"
                stroke="#fff"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="auth-brand-name">Plataforma ENADE</span>
        </div>
        <h1>Entrar</h1>
        <p className="lead">
          Use seu e-mail e senha. Alunos recebem a senha inicial da instituição.
        </p>
        <LoginForm />
        <p className="auth-footer">
          Uma tentativa por prova · gabarito liberado conforme a avaliação
        </p>
      </div>
    </main>
  );
}
