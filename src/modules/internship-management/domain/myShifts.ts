/** "Meu Estágio": o plantão mais recente (maior início) aparece primeiro. */
export function newestShiftsFirst<T extends { starts_at: string }>(shifts: readonly T[]): T[] {
  return [...shifts].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
}
