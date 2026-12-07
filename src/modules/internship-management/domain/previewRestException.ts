/** Historical authorization, retained for audit references and regression fixtures only.
 * Superseded for new planning by the general 24h floor; never applied by the generator.
 * Explicit Coordination authorization of 16/10/2026, subsequently extended to publication.
 * See docs/ESTAGIO_EXCECAO_HAMILTON_2026_10_18.md. Applies only to the identified service.
 */
export const hamiltonPreviewAuthorization = {
  programId: "345ddc36-01c1-4c86-8410-9bcd2d38ba6f",
  studentId: "711a0481-3a38-42e4-8aed-bec0cb22ef49",
  siteId: "e7816c14-3319-41ae-8e49-af2c009a584b",
  date: "2026-10-18",
  templateCode: "GUARDA-VIDA",
  startsAt: "2026-10-18T13:00:00Z",
  endsAt: "2026-10-18T21:00:00Z",
  previousServiceEndsAt: "2026-10-17T09:00:00Z",
  previousAssignmentId: "71f1378b-1ad7-43d9-ac95-b0a7a515cf35",
  minimumRestMinutes: 28 * 60,
  note: "Exceção pontual autorizada pela Coordenação: 28h de descanso para Hamilton em Fazendinha, 18/10/2026. Regra geral de 48h mantida.",
} as const;

export function matchesHamiltonRestAuthorization(
  programId: string | undefined,
  line: { studentId: string; siteId: string; date: string; templateCode: string },
): boolean {
  const authorization = hamiltonPreviewAuthorization;
  return (
    programId === authorization.programId &&
    line.studentId === authorization.studentId &&
    line.siteId === authorization.siteId &&
    line.date === authorization.date &&
    line.templateCode === authorization.templateCode
  );
}
