import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";

export default async function Home() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/student");
  }
  return (
    <main className="container">
      <div className="hero">
        <h1>
          Treine para o <span>ENADE</span> com provas reais
        </h1>
        <p>
          Resolva questões de edições anteriores, acompanhe seu desempenho e
          confira o gabarito ao finalizar cada prova.
        </p>
        <p>
          <Link className="btn btn-primary" href="/login">
            Entrar na plataforma
          </Link>
        </p>
      </div>
    </main>
  );
}
