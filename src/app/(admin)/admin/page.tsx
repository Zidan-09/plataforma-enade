import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { logoutAction } from "../../(auth)/login/actions";

export default async function AdminHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "ADMIN") {
    redirect("/student");
  }
  return (
    <main>
      <h1>Área do administrador</h1>
      <p>Acesso restrito a ADMIN verificado no servidor.</p>
      <form action={logoutAction}>
        <button type="submit">Sair</button>
      </form>
    </main>
  );
}
