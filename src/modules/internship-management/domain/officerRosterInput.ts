export const OFFICER_SITE_CODES = ["superior", "gbm1", "gbm2", "gbm5"] as const;
export type OfficerSiteCode = (typeof OFFICER_SITE_CODES)[number];

export type OfficerRosterEntryInput = {
  duty_date: string;
  site_code: OfficerSiteCode;
  responsible_name: string;
  phone: string;
  is_officer: boolean;
};

export type OfficerRosterDraft = {
  source_reference: string;
  period_start: string;
  period_end: string;
  source_document_id: string | null;
  entries: OfficerRosterEntryInput[];
};

export function rosterDays(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return [];
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const days = Math.round((end - start) / 86_400_000) + 1;
  if (days > 31) return [];
  const result = Array.from({ length: days }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10),
  );
  return result[0] === from && result.at(-1) === to ? result : [];
}

export function normalizeOfficerPhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const full = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^55\d{10,11}$/.test(full) ? full : null;
}

export function validateOfficerRosterDraft(draft: OfficerRosterDraft): string | null {
  if (draft.source_reference.trim().length < 3 || draft.source_reference.trim().length > 120) {
    return "Informe a referência da escala DOP.";
  }
  const days = rosterDays(draft.period_start, draft.period_end);
  if (!days.length) return "Informe um período válido de até 31 dias.";
  if (draft.entries.length !== days.length * OFFICER_SITE_CODES.length) {
    return "Preencha os quatro responsáveis de cada dia.";
  }
  const keys = new Set<string>();
  for (const entry of draft.entries) {
    if (!days.includes(entry.duty_date) || !OFFICER_SITE_CODES.includes(entry.site_code)) {
      return "Há uma data ou unidade fora do período.";
    }
    const key = `${entry.duty_date}:${entry.site_code}`;
    if (keys.has(key)) return "Há uma data e unidade repetidas.";
    keys.add(key);
    if (entry.responsible_name.trim().length < 3 || entry.responsible_name.trim().length > 120) {
      return `Informe o responsável em ${entry.duty_date}.`;
    }
    if (!normalizeOfficerPhone(entry.phone)) return `Confira o telefone em ${entry.duty_date}.`;
    if (
      typeof entry.is_officer !== "boolean" ||
      (entry.site_code === "superior" && !entry.is_officer)
    ) {
      return "Revise a classificação de oficial ou outro responsável.";
    }
  }
  return null;
}
