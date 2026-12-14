import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import {
  OFFICER_DUTIES,
  OFFICER_ROSTER_DATES,
  OFFICER_ROSTER_SOURCE,
  type BeachOfficerDuty,
  type OfficerDuty,
} from "../domain/officerDutyRoster";

type Roster = Database["public"]["Tables"]["internship_officer_rosters"]["Row"];
type Entry = Database["public"]["Tables"]["internship_officer_roster_entries"]["Row"];

const siteNames: Record<string, OfficerDuty["site"]> = {
  superior: "Superior de Dia",
  gbm1: "1º GBM",
  gbm2: "2º GBM",
  gbm5: "5º GBM",
};

function toDuty(entry: Entry): OfficerDuty {
  const site = siteNames[entry.site_code];
  if (!site) throw new Error("Unidade inválida na escala DOP.");
  const base = { date: entry.duty_date, site };
  if (entry.is_officer) {
    return { ...base, officer_name: entry.responsible_name, phone: entry.phone };
  }
  return {
    ...base,
    officer_name: null,
    phone: null,
    other_responsible: entry.responsible_name,
    other_phone: entry.phone,
  };
}

export type DisplayOfficerRoster = {
  source: string;
  from: string;
  to: string;
  duties: OfficerDuty[];
  featuredDate: string | null;
};

/** O último documento publicado para a data prevalece; a semana anterior segue no histórico. */
export async function loadOfficerDutiesForDates(dates: string[]): Promise<OfficerDuty[]> {
  const unique = [...new Set(dates)].sort();
  if (!unique.length) return [];
  const client = createSupabaseServerClient();
  const rosters = await client
    .from("internship_officer_rosters")
    .select("*")
    .lte("period_start", unique.at(-1)!)
    .gte("period_end", unique[0])
    .order("published_at", { ascending: false });
  if (rosters.error) throw new Error("Não foi possível consultar as escalas DOP.");
  const headers = (rosters.data ?? []) as Roster[];
  const entries = headers.length
    ? await client
        .from("internship_officer_roster_entries")
        .select("*")
        .in(
          "roster_id",
          headers.map((roster) => roster.id),
        )
        .in("duty_date", unique)
    : { data: [] as Entry[], error: null };
  if (entries.error) throw new Error("Não foi possível consultar os oficiais da escala DOP.");
  const byRoster = new Map<string, Entry[]>();
  for (const entry of entries.data ?? []) {
    byRoster.set(entry.roster_id, [...(byRoster.get(entry.roster_id) ?? []), entry]);
  }
  return unique.flatMap((date) => {
    const latest = headers.find(
      (roster) => roster.period_start <= date && roster.period_end >= date,
    );
    return latest
      ? (byRoster.get(latest.id) ?? []).filter((entry) => entry.duty_date === date).map(toDuty)
      : OFFICER_DUTIES.filter((duty) => duty.date === date);
  });
}

export async function loadOfficerRosterForCard(today: string): Promise<DisplayOfficerRoster> {
  const client = createSupabaseServerClient();
  const upcoming = await client
    .from("internship_officer_rosters")
    .select("*")
    .gte("period_end", today)
    .order("period_start", { ascending: true })
    .limit(100);
  if (upcoming.error) throw new Error("Não foi possível consultar a escala DOP.");
  const headers = (upcoming.data ?? []) as Roster[];
  const current = headers
    .filter((roster) => roster.period_start <= today)
    .sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
  const future = headers
    .filter((roster) => roster.period_start > today)
    .sort(
      (a, b) =>
        a.period_start.localeCompare(b.period_start) ||
        b.published_at.localeCompare(a.published_at),
    )[0];
  let chosen = current ?? future;
  if (!chosen) {
    const previous = await client
      .from("internship_officer_rosters")
      .select("*")
      .order("period_end", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (previous.error) throw new Error("Não foi possível consultar a última escala DOP.");
    chosen = previous.data ?? undefined;
  }
  if (!chosen) {
    return {
      source: OFFICER_ROSTER_SOURCE,
      from: OFFICER_ROSTER_DATES.from,
      to: OFFICER_ROSTER_DATES.to,
      duties: [...OFFICER_DUTIES],
      featuredDate:
        today < OFFICER_ROSTER_DATES.from
          ? OFFICER_ROSTER_DATES.from
          : today <= OFFICER_ROSTER_DATES.to
            ? today
            : null,
    };
  }
  const entries = await client
    .from("internship_officer_roster_entries")
    .select("*")
    .eq("roster_id", chosen.id)
    .order("duty_date");
  if (entries.error) throw new Error("Não foi possível consultar os nomes da escala DOP.");
  return {
    source: chosen.source_reference,
    from: chosen.period_start,
    to: chosen.period_end,
    duties: ((entries.data ?? []) as Entry[]).map(toDuty),
    featuredDate:
      today < chosen.period_start ? chosen.period_start : today <= chosen.period_end ? today : null,
  };
}

export async function listOfficerRosters(): Promise<Roster[]> {
  const result = await createSupabaseServerClient()
    .from("internship_officer_rosters")
    .select("*")
    .order("published_at", { ascending: false })
    .limit(20);
  if (result.error) throw new Error("Não foi possível carregar as escalas cadastradas.");
  return result.data ?? [];
}

export async function listOfficerRosterDocuments() {
  const client = createSupabaseServerClient();
  const type = await client
    .from("schedule_types")
    .select("id")
    .eq("code", "superior_comando_socorro")
    .maybeSingle();
  if (type.error || !type.data) return [];
  const documents = await client
    .from("schedule_documents")
    .select("id,original_filename,period_start,period_end")
    .eq("schedule_type_id", type.data.id)
    .eq("publication_status", "published")
    .order("published_at", { ascending: false })
    .limit(30);
  if (documents.error) throw new Error("Não foi possível carregar os PDFs DOP.");
  return documents.data ?? [];
}

/** Escala do oficial de praia nas datas pedidas; sem tabela ou em falha, não sugere ninguém. */
export async function loadBeachOfficersForDates(dates: string[]): Promise<BeachOfficerDuty[]> {
  const unique = [...new Set(dates)];
  if (!unique.length) return [];
  const { data, error } = await createSupabaseServerClient()
    .from("internship_beach_officer_duties")
    .select("duty_date, officer_name, phone")
    .in("duty_date", unique);
  return error ? [] : (data ?? []);
}

export async function listBeachOfficers(from: string) {
  const { data, error } = await createSupabaseServerClient()
    .from("internship_beach_officer_duties")
    .select("duty_date, officer_name, phone, updated_at")
    .gte("duty_date", from)
    .order("duty_date")
    .limit(120);
  return error ? null : (data ?? []);
}
