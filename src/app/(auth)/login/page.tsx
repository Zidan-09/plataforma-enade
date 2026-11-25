import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { LoginForm } from "./form";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/student");
  }
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <h1>Plataforma ENADE</h1>
        <p className="lead">Entre com seu e-mail e senha para continuar.</p>
        <LoginForm />
      </div>
    </main>
  );
}
