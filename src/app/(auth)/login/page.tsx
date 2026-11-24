import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { LoginForm } from "./form";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/student");
  }
  return (
    <main>
      <h1>Plataforma ENADE — Entrar</h1>
      <LoginForm />
    </main>
  );
}
