import { ClearMobileSession } from "@/components/app/MobileSession";
import { redirect } from "next/navigation";
import { LoginForm } from "./LoginForm";
import { OfflineRosterSession } from "@/components/app/schedules/OfflineRosterSession";
import { OfflineQtsSession } from "@/components/app/qts/OfflineQtsSession";
import { getSession, homePathForRole } from "@/modules/identity/presentation/session";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    if (session.isFirstAccess) redirect("/primeiro-acesso");
    redirect(homePathForRole(session.role));
  }

  return (
    <div>
      <ClearMobileSession />
      <OfflineRosterSession userId={null} />
      <OfflineQtsSession userId={null} />
      <h2 className="mb-5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        Acessar o sistema
      </h2>
      <LoginForm />
    </div>
  );
}
