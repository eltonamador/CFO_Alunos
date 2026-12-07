import { UpcomingInternshipSchedule } from "@/components/app/internship/UpcomingInternshipSchedule";
import { requireRole } from "@/components/app/RoleGuard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { searchInstructorCards, signedPhotoUrl } from "@/lib/supabase/queries/students";
import { SearchInput } from "@/components/ui/SearchInput";
import { StudentListCard } from "@/components/app/StudentListCard";
import { TodayTomorrowDuty } from "@/components/app/schedules/TodayTomorrowDuty";
import { getDutyOverview } from "@/modules/schedule-repository/infrastructure/dashboardQueries";
import { QtsDashboardCard } from "@/components/app/qts/QtsDashboardCard";
import { getQtsOverview } from "@/modules/qts/infrastructure/queries";
import { AcademicInstructionDashboardAlert } from "@/components/app/academic/AcademicInstructionDashboardAlert";

export const metadata = { title: "Instrutor" };

interface PageProps {
  searchParams: { q?: string };
}

export default async function InstrutorHome({ searchParams }: PageProps) {
  await requireRole("instrutor");

  const supabase = createSupabaseServerClient();
  const [results, dutyOverview, qtsOverview] = await Promise.all([
    searchInstructorCards(supabase, searchParams.q ?? ""),
    getDutyOverview(),
    getQtsOverview(),
  ]);

  const cardsWithPhotos = await Promise.all(
    results.map(async (r) => ({
      ...r,
      photoUrl: await signedPhotoUrl(supabase, r.photo_path),
    })),
  );

  return (
    <div className="space-y-4">
      <header className="space-y-1 border-b pb-4 sm:pb-5">
        <h1 className="page-heading">Buscar aluno</h1>
        <p className="text-sm text-muted-foreground">Por número ou nome de guerra</p>
      </header>

      <SearchInput placeholder="Ex.: 07 ou Águia" aria-label="Buscar aluno por número ou nome de guerra" />

      {cardsWithPhotos.length === 0 ? (
        <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          {searchParams.q ? "Nenhum resultado." : "Digite acima para buscar."}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {cardsWithPhotos.map((c) => (
            <StudentListCard
              key={c.id}
              href={`/instrutor/${c.id}`}
              studentNumber={c.student_number}
              warName={c.war_name}
              fullName={c.full_name}
              pelotao={c.pelotao}
              photoUrl={c.photoUrl}
              badges={c.has_restriction ? [{ label: "Restrição", variant: "warning" }] : []}
            />
          ))}
        </div>
      )}
      <TodayTomorrowDuty overview={dutyOverview} schedulesHref="/instrutor/escalas" />
      <UpcomingInternshipSchedule />
      <QtsDashboardCard overview={qtsOverview} />
      <AcademicInstructionDashboardAlert role="instrutor" />
    </div>
  );
}
