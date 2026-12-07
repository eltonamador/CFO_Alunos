export const CFSD_ACTIVITY_CODE = "apoio_ao_cfsd";

export function isCfsdActivity(code: string | null | undefined): boolean {
  return code === CFSD_ACTIVITY_CODE;
}

/** Entradas locais de Belém; rejeita datas normalizadas silenciosamente pelo Date. */
export function cfsdInstant(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-03:00`);
  if (!Number.isFinite(date.getTime())) return null;
  const roundTrip = new Date(date.getTime() - 3 * 3600000).toISOString().slice(0, 16);
  return roundTrip === value ? date.toISOString() : null;
}

export function cfsdLocalInput(instant: string): string {
  return new Date(Date.parse(instant) - 3 * 3600000).toISOString().slice(0, 16);
}

export function cfsdEndInput(start: string, minutes: number): string {
  const instant = cfsdInstant(start);
  return instant
    ? cfsdLocalInput(new Date(Date.parse(instant) + minutes * 60000).toISOString())
    : "";
}
