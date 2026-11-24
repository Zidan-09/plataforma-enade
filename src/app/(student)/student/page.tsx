import { redirect } from "next/navigation";
import { getCurrentSession } from "@/modules/identity/presentation/get-session";
import { logoutAction } from "../../(auth)/login/actions";

export default async function StudentHome() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return (
    <main>
      <h1>Área do aluno</h1>
      <p>Sessão autenticada no servidor.</p>
      <form action={logoutAction}>
        <button type="submit">Sair</button>
      </form>
    </main>
  );
}
