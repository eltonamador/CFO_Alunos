import { redirect } from "next/navigation";
import { getSession, homePathForRole } from "@/modules/identity/presentation/session";
/** A delegação de administração do estágio NÃO autoriza acesso a notas. */
export async function requireScoreCoordination() {
  const session = await getSession();
  if (!session || !session.active) redirect("/login");
  if (session.role !== "coordenacao") redirect(homePathForRole(session.role));
  return session;
}
