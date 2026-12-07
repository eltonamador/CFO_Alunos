import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import PairSwapPage from "./page";
import { reviewChangeFromDatabase } from "@/modules/internship-management/infrastructure/changeImpact";
import { incompleteChangeImpact } from "@/modules/internship-management/domain/changeImpact";
vi.mock("@/modules/internship-management/infrastructure/changeImpact", () => ({ reviewChangeFromDatabase: vi.fn() }));
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireInternshipManager } from "@/modules/internship-management/presentation/access";

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/modules/internship-management/presentation/access", () => ({ requireInternshipManager: vi.fn() }));
vi.mock("@/modules/internship-management/presentation/changeApprovalActions", () => ({ decideInternshipChangeAction: "/decidir" }));
vi.mock("@/modules/internship-management/presentation/ScalePdfPanel", () => ({
  ScalePdfLinks: ({ start, end, service, gbm, signatory }: {
    start: string; end: string; service: string; gbm?: { id: string }; signatory: string;
  }) => <a href={`/pdf?inicio=${start}&fim=${end}&servico=${service}${gbm ? `&gbm=${gbm.id}` : ""}&assinatura=${signatory}`}>Baixar PDF</a>,
}));

function database(issued: boolean, crossDay = false, pending = false) {
  const tables: Record<string, unknown> = {
    internship_change_requests: {
      id: "pedido", change_type: "permuta", assignment_id: "primeira", other_assignment_id: "segunda",
      status: pending ? "pendente" : "homologada", reason: "Permuta consensual GBM/GV",
    },
    internship_assignments: [
      { id: "primeira", shift_id: "turno-gbm", student_id: "a", status: "substituida" },
      { id: "segunda", shift_id: "turno-gv", student_id: "b", status: "substituida" },
    ],
    internship_shifts: [
      { id: "turno-gbm", site_id: "gbm", activity_type_id: "ar", program_id: "programa", starts_at: "2026-10-11T06:00:00-03:00", ends_at: "2026-10-12T06:00:00-03:00", planned_minutes: 1440 },
      crossDay
        ? { id: "turno-gv", site_id: "gbm", activity_type_id: "ar", program_id: "programa", starts_at: "2026-10-18T06:00:00-03:00", ends_at: "2026-10-19T06:00:00-03:00", planned_minutes: 1440 }
        : { id: "turno-gv", site_id: "praia", activity_type_id: "gv", program_id: "programa", starts_at: "2026-10-11T09:00:00-03:00", ends_at: "2026-10-11T18:00:00-03:00", planned_minutes: 540 },
    ],
    internship_sites: [{ id: "gbm", name: "1º GBM" }, { id: "praia", name: "Fazendinha" }],
    internship_activity_types: [{ id: "ar", code: "ar", name: "AR" }, { id: "gv", code: "guarda_vida", name: "Guarda-vida" }],
    internship_scale_numbers: issued ? [
      { id: "pdf-gbm", service: "gbm", gbm_site_id: "gbm", period_start: "2026-10-05", period_end: "2026-10-11" },
      { id: "pdf-gv", service: "praia", gbm_site_id: null, period_start: "2026-10-10", period_end: "2026-10-12" },
      { id: "pdf-outro", service: "gbm", gbm_site_id: "outro-gbm", period_start: "2026-10-05", period_end: "2026-10-11" },
      ...(crossDay ? [{ id: "pdf-gbm-2", service: "gbm", gbm_site_id: "gbm", period_start: "2026-10-12", period_end: "2026-10-18" }] : []),
    ] : [],
    internship_scale_revisions: [
      { scale_number_id: "pdf-gv", snapshot: { signatory: "supervisor" }, revision: 1 },
      { scale_number_id: "pdf-gv", snapshot: { signatory: "coordenador" }, revision: 0 },
      { scale_number_id: "pdf-gbm", snapshot: { signatory: "coordenador" }, revision: 0 },
    ],
  };
  const from = vi.fn((table: string) => {
    const result = { data: tables[table], error: null };
    const query = {
      select: vi.fn(), eq: vi.fn(), in: vi.fn(), is: vi.fn(), lte: vi.fn(), gte: vi.fn(), order: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue(result),
      then: Promise.resolve(result).then.bind(Promise.resolve(result)),
    };
    for (const method of [query.select, query.eq, query.in, query.is, query.lte, query.gte, query.order]) method.mockReturnValue(query);
    return query;
  });
  return {
    from,
    rpc: vi.fn((name: string) => {
      if (name === "internship_coordination_schedule") return Promise.resolve({ error: null, data: [
        { assignment_id: "primeira", student_id: "a", shift_status: "publicado", assignment_status: "prevista", starts_at: "2026-10-11T06:00:00-03:00", ends_at: "2026-10-12T06:00:00-03:00" },
        { assignment_id: "segunda", student_id: "b", shift_status: "publicado", assignment_status: "prevista", starts_at: crossDay ? "2026-10-18T06:00:00-03:00" : "2026-10-11T09:00:00-03:00", ends_at: crossDay ? "2026-10-19T06:00:00-03:00" : "2026-10-11T18:00:00-03:00" },
      ] });
      if (name === "permanence_planning_context") return Promise.resolve({ error: null, data: [] });
      if (name === "internship_coordination_workload") return Promise.resolve({ error: null, data: [
        { student_id: "a", validated_minutes: 720, planned_minutes: 1440 },
        { student_id: "b", validated_minutes: 720, planned_minutes: 1440 },
      ] });
      return Promise.resolve({ error: null, data: [
        { id: "a", student_number: 1, war_name: "ALFA" },
        { id: "b", student_number: 2, war_name: "BRAVO" },
      ] });
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(reviewChangeFromDatabase).mockResolvedValue({ ...incompleteChangeImpact(), complete: true, issues: [], fingerprint: "confirmed" });
  vi.mocked(requireInternshipManager).mockResolvedValue({ active: true, role: "coordenacao" } as Awaited<ReturnType<typeof requireInternshipManager>>);
});

it.each(["aluno", "coordenacao"] as const)("mostra a mesma análise de impacto para %s", async role => {
  vi.mocked(requireInternshipManager).mockResolvedValue({ active: true, role, canManageInternship: true } as Awaited<ReturnType<typeof requireInternshipManager>>);
  vi.mocked(createSupabaseServerClient).mockReturnValue(database(false, true, true) as unknown as ReturnType<typeof createSupabaseServerClient>);
  render(await PairSwapPage({ params: { id: "pedido" } }));
  expect(screen.getByRole("region", { name: "Análise de impacto da alteração" })).toBeInTheDocument();
  expect(reviewChangeFromDatabase).toHaveBeenCalledWith(expect.anything(), { assignmentId: "primeira", otherAssignmentId: "segunda" }, { requestId: "pedido" });
  if (role === "aluno") expect(screen.queryByRole("button", { name: "Homologar os dois plantões" })).not.toBeInTheDocument();
});

it("consulta incompleta mantém revisão visível e impede homologação", async () => {
  vi.mocked(reviewChangeFromDatabase).mockRejectedValue(new Error("source unavailable"));
  vi.mocked(createSupabaseServerClient).mockReturnValue(database(false, true, true) as unknown as ReturnType<typeof createSupabaseServerClient>);
  render(await PairSwapPage({ params: { id: "pedido" } }));
  expect(screen.getByText(/Conferência incompleta/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Homologar os dois plantões" })).toBeDisabled();
});

it("publica GBM e praia separadamente com períodos e assinaturas das respectivas emissões", async () => {
  vi.mocked(createSupabaseServerClient).mockReturnValue(database(true) as unknown as ReturnType<typeof createSupabaseServerClient>);
  render(await PairSwapPage({ params: { id: "pedido" } }));
  const links = screen.getAllByRole("link", { name: "Baixar PDF" });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "/pdf?inicio=2026-10-05&fim=2026-10-11&servico=gbm&gbm=gbm&assinatura=coordenador");
  expect(links[1]).toHaveAttribute("href", "/pdf?inicio=2026-10-10&fim=2026-10-12&servico=praia&assinatura=supervisor");
  const cadet = screen.getByText("01 · ALFA").parentElement!;
  expect(within(cadet).getByText(/^Antes:/)).toHaveTextContent("06:00–06:00 de 12/10/2026");
  expect(within(cadet).getByText(/^Agora:/)).toHaveTextContent("Guarda-vida · Fazendinha · 9 h 00 min · 11/10/2026 · 09:00–18:00");
  expect(within(cadet).getByText(/Carga prevista:/)).toHaveTextContent("−15 h 00 min");
});

it("mostra os dois PDFs quando a permuta cruza semanas no mesmo GBM", async () => {
  vi.mocked(createSupabaseServerClient).mockReturnValue(database(true, true) as unknown as ReturnType<typeof createSupabaseServerClient>);
  render(await PairSwapPage({ params: { id: "pedido" } }));
  const links = screen.getAllByRole("link", { name: "Baixar PDF" });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "/pdf?inicio=2026-10-05&fim=2026-10-11&servico=gbm&gbm=gbm&assinatura=coordenador");
  expect(links[1]).toHaveAttribute("href", "/pdf?inicio=2026-10-12&fim=2026-10-18&servico=gbm&gbm=gbm&assinatura=coordenador");
  expect(screen.getByText(/Entre dias, as horas reservadas são iguais/)).toBeInTheDocument();
});

it("oferece primeira emissão da semana sem inserir GBM no PDF de guarda-vida", async () => {
  vi.mocked(createSupabaseServerClient).mockReturnValue(database(false) as unknown as ReturnType<typeof createSupabaseServerClient>);
  render(await PairSwapPage({ params: { id: "pedido" } }));
  const links = screen.getAllByRole("link", { name: "Baixar PDF" });
  expect(links[1]).toHaveAttribute("href", "/pdf?inicio=2026-10-05&fim=2026-10-11&servico=praia&assinatura=coordenador");
  expect(screen.getAllByText(/primeira emissão$/)).toHaveLength(2);
});
