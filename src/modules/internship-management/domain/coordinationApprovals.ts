/** Coordination confirmation of 09/10/2026; see ESTAGIO_DIRETRIZ_EQUIDADE_2026_10_09.md.
 * Match the participation, so its later digital record replaces this credit without duplication.
 */
const confirmations: Record<string, number> = {
  "bb5c148e-3b5c-4d4a-828d-00c9ffb6afec": 720,
  "a4e72702-defc-4169-9d6a-809f5aacaa6f": 720,
};
export function coordinationApprovedMinutes(assignmentId: string) {
  return confirmations[assignmentId] ?? null;
}
