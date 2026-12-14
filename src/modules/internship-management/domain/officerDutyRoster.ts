import type { OfficerContact } from "./officerContact";

export const OFFICER_ROSTER_SOURCE = "DOP 0121/2026";
export const OFFICER_ROSTER_DATES = { from: "2026-10-07", to: "2026-10-13" };
export const OFFICER_SITES = ["Superior de Dia", "1º GBM", "2º GBM", "5º GBM"] as const;

export type OfficerDuty = {
  date: string;
  site: (typeof OFFICER_SITES)[number];
  officer_name: string | null;
  phone: string | null;
  other_responsible?: string;
  other_phone?: string;
};

// Escalas de Superior de Dia e Oficial Chefe/Comandante do Socorro,
// páginas 3–5 do ofício DOP 0121/2026.
// No 2º GBM, 07 e 13/10 têm um subtenente escalado; ele não é opção de oficial.
export const OFFICER_DUTIES: readonly OfficerDuty[] = [
  {
    date: "2026-10-07",
    site: "Superior de Dia",
    officer_name: "TEN CEL FERREIRA",
    phone: "5596981015000",
  },
  {
    date: "2026-10-08",
    site: "Superior de Dia",
    officer_name: "MAJ CHARLLYS",
    phone: "5596981267205",
  },
  {
    date: "2026-10-09",
    site: "Superior de Dia",
    officer_name: "MAJ MARCOS",
    phone: "5596991945074",
  },
  {
    date: "2026-10-10",
    site: "Superior de Dia",
    officer_name: "MAJ VILHENA",
    phone: "5596991045648",
  },
  {
    date: "2026-10-11",
    site: "Superior de Dia",
    officer_name: "MAJ CANTUÁRIA",
    phone: "5596981188223",
  },
  {
    date: "2026-10-12",
    site: "Superior de Dia",
    officer_name: "MAJ LEITE",
    phone: "5596984044513",
  },
  {
    date: "2026-10-13",
    site: "Superior de Dia",
    officer_name: "TEN CEL TALYNY",
    phone: "5596991477333",
  },
  { date: "2026-10-07", site: "1º GBM", officer_name: "2º TEN MARCEL", phone: "5596991279118" },
  {
    date: "2026-10-08",
    site: "1º GBM",
    officer_name: "2º TEN PAULO ROBERTO",
    phone: "5596991542384",
  },
  { date: "2026-10-09", site: "1º GBM", officer_name: "1º TEN LÍGIA", phone: "5596991472262" },
  { date: "2026-10-10", site: "1º GBM", officer_name: "CAP LOUISE", phone: "5596981287300" },
  { date: "2026-10-11", site: "1º GBM", officer_name: "CAP LAZAMÉ", phone: "5596981066899" },
  { date: "2026-10-12", site: "1º GBM", officer_name: "CAP MARLLUS", phone: "5596981103037" },
  { date: "2026-10-13", site: "1º GBM", officer_name: "1º TEN RIBAMAR", phone: "5596981424252" },
  {
    date: "2026-10-07",
    site: "2º GBM",
    officer_name: null,
    phone: null,
    other_responsible: "SUBTEN DAMASCENO",
    other_phone: "5596981133414",
  },
  { date: "2026-10-08", site: "2º GBM", officer_name: "2º TEN GAMELEIRA", phone: "5596981051769" },
  { date: "2026-10-09", site: "2º GBM", officer_name: "2º TEN DENIS", phone: "5596984057688" },
  { date: "2026-10-10", site: "2º GBM", officer_name: "1º TEN SIMON", phone: "5596991269932" },
  { date: "2026-10-11", site: "2º GBM", officer_name: "2º TEN ADVAN", phone: "5596981423782" },
  { date: "2026-10-12", site: "2º GBM", officer_name: "2º TEN RILSON", phone: "5596991146336" },
  {
    date: "2026-10-13",
    site: "2º GBM",
    officer_name: null,
    phone: null,
    other_responsible: "SUBTEN DAMASCENO",
    other_phone: "5596981133414",
  },
  { date: "2026-10-07", site: "5º GBM", officer_name: "2º TEN ALBERTO", phone: "5596981165954" },
  { date: "2026-10-08", site: "5º GBM", officer_name: "2º TEN DORIVAL", phone: "5596991473564" },
  { date: "2026-10-09", site: "5º GBM", officer_name: "2º TEN SIMONE", phone: "5596981461991" },
  { date: "2026-10-10", site: "5º GBM", officer_name: "2º TEN ANNE", phone: "5596991694212" },
  { date: "2026-10-11", site: "5º GBM", officer_name: "1º TEN CLINGER", phone: "5596991548329" },
  { date: "2026-10-12", site: "5º GBM", officer_name: "2º TEN ALBERTO", phone: "5596981165954" },
  { date: "2026-10-13", site: "5º GBM", officer_name: "2º TEN HERIKA", phone: "5596991427701" },
];

export function belemDate(value: Date | string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Belem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function officerDutiesOn(
  date: string,
  duties: readonly OfficerDuty[] = OFFICER_DUTIES,
): OfficerDuty[] {
  return duties.filter((duty) => duty.date === date);
}

export function featuredOfficerDate(today: string): string | null {
  if (today < OFFICER_ROSTER_DATES.from) return OFFICER_ROSTER_DATES.from;
  if (today <= OFFICER_ROSTER_DATES.to) return today;
  return null;
}

export function scheduledOfficerForShift(
  siteName: string,
  startsAt: string,
  duties: readonly OfficerDuty[] = OFFICER_DUTIES,
): OfficerDuty | undefined {
  const site = /^(1º|2º|5º) GBM/.exec(siteName)?.[0];
  return duties.find((duty) => duty.site === site && duty.date === belemDate(startsAt));
}

export function officerChoicesForShift(
  siteName: string,
  startsAt: string,
  verified: OfficerContact[],
  duties: readonly OfficerDuty[] = OFFICER_DUTIES,
): OfficerContact[] {
  if (!/^(1º|2º|5º) GBM/.test(siteName)) return verified;
  const duty = scheduledOfficerForShift(siteName, startsAt, duties);
  const superior = officerDutiesOn(belemDate(startsAt), duties).find(
    (item) => item.site === "Superior de Dia",
  );
  const scheduled: OfficerContact[] = [];
  if (duty?.officer_name && duty.phone) {
    scheduled.push({ officer_name: duty.officer_name, phone: duty.phone, source: "roster" });
  }
  if (superior?.officer_name && superior.phone) {
    scheduled.push({
      officer_name: superior.officer_name,
      phone: superior.phone,
      source: "roster-superior",
    });
  }
  const matches = (left: OfficerContact, right: OfficerContact) =>
    left.officer_name.toLocaleLowerCase("pt-BR") ===
      right.officer_name.toLocaleLowerCase("pt-BR") && left.phone === right.phone;
  const choices = scheduled.map(
    (contact) => verified.find((item) => matches(item, contact)) ?? contact,
  );
  return [
    ...choices,
    ...verified.filter((contact) => !choices.some((item) => matches(item, contact))),
  ];
}

export type BeachOfficerDuty = { duty_date: string; officer_name: string; phone: string };

/** Oficial de praia escalado para o dia (Belém) do plantão; um por dia, para todos os postos. */
export function beachOfficerForShift(
  startsAt: string,
  duties: readonly BeachOfficerDuty[],
): BeachOfficerDuty | null {
  const date = belemDate(startsAt);
  return duties.find((duty) => duty.duty_date === date) ?? null;
}

/** Sugere primeiro o oficial de praia escalado, sem repetir um contato já confirmado. */
export function withBeachOfficer(
  contacts: OfficerContact[],
  duty: BeachOfficerDuty | null,
): OfficerContact[] {
  if (!duty) return contacts;
  const same = (contact: OfficerContact) =>
    contact.officer_name.toLocaleLowerCase("pt-BR") ===
      duty.officer_name.toLocaleLowerCase("pt-BR") && contact.phone === duty.phone;
  return [
    { officer_name: duty.officer_name, phone: duty.phone, source: "roster-praia" },
    ...contacts.filter((contact) => !same(contact)),
  ];
}
