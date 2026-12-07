import { readFileSync, writeFileSync } from "node:fs";
import {
  buildCfsdT5Preview,
  type CfsdT5PreviewInput,
} from "../src/modules/internship-management/application/cfsdT5Preview";

// Geração local a partir de uma consulta já extraída. Sem .env, cliente de banco ou rede.
const [snapshotPath, reportPath] = process.argv.slice(2);
if (!snapshotPath || !reportPath)
  throw new Error("Uso: node --import tsx scripts/preview-cfsd-t5.ts snapshot.json previa.md");
const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8")) as {
  checkedAt: string;
  finalCheckedAt?: string;
  projectId: string;
  programId: string;
  databaseRole: string;
  coordinationAccess: boolean;
  validation?: {
    moduleTestsPassed: number;
    newPreviewTestsPassed: number;
    typecheck: string;
    eslint: string;
    formatting: string;
  };
  sourceImage: string;
  sourceImageSha256: string;
  input: CfsdT5PreviewInput;
  preservation: {
    before: { name: string; rows: number; hash: string }[];
    after: { name: string; rows: number; hash: string }[];
    concurrentChanges?: {
      name: string;
      added: unknown[];
      previousRowsVerified: number;
      previousRowsHash: string;
      source: string;
    }[];
  };
};
if (snapshot.databaseRole !== "authenticated" || !snapshot.coordinationAccess)
  throw new Error("A conferência exige consulta autenticada da Coordenação.");
const changedTables = snapshot.preservation.before.filter((before) => {
  const after = snapshot.preservation.after.find((row) => row.name === before.name);
  return !after || after.rows !== before.rows || after.hash !== before.hash;
});
const reconciled = changedTables.every((before) => {
  const after = snapshot.preservation.after.find((row) => row.name === before.name);
  const change = snapshot.preservation.concurrentChanges?.find((row) => row.name === before.name);
  return (
    before.name === "internship_evaluations" &&
    after &&
    change &&
    change.previousRowsVerified === before.rows &&
    change.previousRowsHash === before.hash &&
    after.rows - before.rows === change.added.length
  );
});
if (!reconciled || snapshot.preservation.before.length !== snapshot.preservation.after.length)
  throw new Error(
    "Os registros mudaram durante a conferência. Revise o estado antes de gerar a prévia.",
  );
const preview = buildCfsdT5Preview(snapshot.input);
const date = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Belem",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(value))
    .replace(",", "");
const hours = (minutes: number) => minutes / 60 + "h";
const role = (value: string) =>
  value.startsWith("Cadete")
    ? "Dia ao 1º Ano"
    : value.startsWith("Apoio ao Dia")
      ? "Apoio ao Dia"
      : "Apoio ao CFSD";
const note = (row: (typeof preview.rows)[number]) => {
  const notes: string[] = [];
  if (row.existingDutyIds.length) notes.push("ABM já cadastrado: conciliar");
  if (row.issues.some((issue) => issue.kind === "role_difference"))
    notes.push("função divergente em 28/10");
  for (const issue of row.issues.filter(
    (issue) => !["existing_duty", "role_difference"].includes(issue.kind),
  ))
    notes.push(issue.message);
  return notes.join("; ") || "Sem correspondência ou alerta nos registros consultados";
};
const roleDifferences = preview.rows.flatMap((row) =>
  row.issues
    .filter((issue) => issue.kind === "role_difference")
    .map((issue) => "- " + row.registeredName + ", " + date(row.startsAt) + ": " + issue.message),
);
const intervalIssues = preview.rows.flatMap((row) =>
  row.issues
    .filter((issue) => issue.kind === "rest_under_24h" || issue.kind === "overlap")
    .map((issue) => {
      const existing = snapshot.input.internships.find(
        (candidate) => candidate.id === issue.referenceId,
      );
      const interval = existing
        ? " Serviço existente: " + date(existing.start) + " → " + date(existing.end) + "."
        : "";
      return (
        "- " +
        row.registeredName +
        ", apoio em " +
        date(row.startsAt) +
        ": " +
        issue.message +
        interval
      );
    }),
);
const leadershipMatches = preview.rows.filter((row) =>
  row.issues.some((issue) => issue.kind === "existing_leadership"),
).length;
const lines = [
  "# Prévia do apoio ao CFSD T5 — Semana Zero",
  "",
  "**Somente conferência local. Nenhuma publicação, importação, reserva ou hora real lançada.**",
  "",
  "Decisão vigente da Coordenação: T5 corresponde ao CFSD 2026.3; todas as funções desta escala integram o mesmo apoio. São **20 participações de 18 cadetes, com 12h de Liderança por participação: 240h no total**. J. Borges e Ariadne participam em dois dias diferentes e somam 24h cada.",
  "",
  "O crédito curricular de 12h é independente da duração operacional impressa. Os dez intervalos de 24h e os dez de 12h do PDF foram preservados para conferência, descanso e conciliação. A decisão não concede crédito a outros serviços ABM.",
  "",
  "## Prévia nominal",
  "",
  "Períodos no fuso de Belém, em outubro de 2026. A numeração das linhas corresponde à página 1 do documento.",
  "",
  "| Linha | Nº | Cadete | Função no PDF | Início → término | Duração no PDF | Liderança proposta | Conferência |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...preview.rows.map(
    (row) =>
      "| " +
      [
        row.sourceRow,
        row.studentNumber,
        row.registeredName,
        role(row.dutyFunction),
        date(row.startsAt) + " → " + date(row.endsAt),
        hours(row.operationalMinutes),
        hours(row.creditMinutes),
        note(row),
      ].join(" | ") +
      " |",
  ),
  "",
  "## Totais por cadete",
  "",
  "| Nº | Cadete | Participações | Liderança proposta |",
  "| --- | --- | --- | --- |",
  ...preview.cadets.map(
    (cadet) =>
      "| " +
      [cadet.number, cadet.name, cadet.participations, hours(cadet.creditMinutes)].join(" | ") +
      " |",
  ),
  "| | **Total** | **20** | **240h** |",
  "",
  "## Conciliação com o sistema",
  "",
  "- As 18 identidades foram conciliadas por nome de guerra exato normalizado e matrícula ativa, sem aproximação de nomes.",
  "- " +
    preview.summary.alreadyScheduledParticipations +
    " participações de Dia ao 1º Ano/apoio têm o mesmo cadete e o mesmo intervalo em compromissos ABM publicados. Essas correspondências não são horas de Liderança homologadas e não autorizam cadastrar o compromisso novamente. Registros cancelados/arquivados não entram nessa contagem.",
  ...roleDifferences,
  ...intervalIssues,
  "- As divergências permanecem para conciliação. Todos os nomes e créditos foram mantidos na prévia; nenhuma função, escala ou homologação existente foi alterada.",
  "- Correspondências de Liderança já cadastradas: " +
    leadershipMatches +
    ". Total homologado correspondente: " +
    hours(preview.summary.existingApprovedMinutes) +
    ". Participações em PDF encontradas na janela consultada: " +
    snapshot.input.pdfAssignments.length +
    ".",
  "",
  "## Alcance da implementação local",
  "",
  "A regra de enquadramento foi ajustada na prévia específica, sem ativação no fluxo de gravação. Há uma tela de conferência no código local em /coordenacao/estagio/cfsd/previa-t5?programa=" +
    snapshot.programId +
    ", exclusiva da Coordenação, com consultas pela sessão/RLS, paginação completa e sem comandos de gravação.",
  "",
  "A conferência de registros abrange duplicidades, funções e intervalos próximos, de 23/10 a 03/11. Não equivale a uma liberação operacional integral de QTS, impedimentos, aniversário ou frequência de descansos exatos em 28 dias, nem comprova execução. O período do PDF vai de 26 a 30/10, com término final em 31/10 às 06h.",
  "",
  "Antes de um lançamento real, o fluxo deve vincular os dez compromissos ABM existentes ao crédito de Liderança, sem duplicar ocupação ou horas; manter separadas a duração operacional e a carga curricular; registrar o atesto e a decisão da Coordenação; revalidar os registros. Essa integração de gravação, eventual migração, publicação e lançamentos não foram executados nesta etapa.",
  "",
  "## Evidência da conferência",
  "",
  "- Consulta em " +
    snapshot.checkedAt +
    ", projeto " +
    snapshot.projectId +
    ", programa " +
    snapshot.programId +
    ".",
  "- Papel de banco authenticated, com acesso da Coordenação e RLS. Nenhuma operação DDL/DML executada.",
  "- " +
    snapshot.preservation.before.length +
    " tabelas/visões conferidas: " +
    (snapshot.preservation.before.length - changedTables.length) +
    " com quantidades e hashes idênticos, incluindo escalas, horas, catálogo e estruturas CFSD.",
  ...(snapshot.preservation.concurrentChanges ?? []).map(
    (change) =>
      "- Movimento concomitante conciliado: " +
      change.source +
      " Os " +
      change.previousRowsVerified +
      " registros anteriores mantêm o mesmo hash (" +
      change.previousRowsHash +
      ").",
  ),
  ...(snapshot.finalCheckedAt
    ? ["- Fechamento da preservação em " + snapshot.finalCheckedAt + "."]
    : []),
  "- Fonte documental: " +
    preview.source.filename +
    ", página 1, imagem preservada em " +
    "[imagem da página 1](" +
    snapshot.sourceImage.replace(/^docs\//, "") +
    ")" +
    ".",
  "- SHA-256 da imagem de origem: " + snapshot.sourceImageSha256 + ".",
  "- Dados da conferência e referências dos registros: [evidência JSON](evidencias/cfsd-previa-t5-2026-11-14.json).",
  ...(snapshot.validation
    ? [
        "",
        "## Validação local",
        "",
        "- " +
          snapshot.validation.moduleTestsPassed +
          " testes do módulo aprovados, incluindo " +
          snapshot.validation.newPreviewTestsPassed +
          " novos testes de crédito, conciliação, proteção de acesso, revisão vigente e tela sem gravação.",
        "- TypeScript: " +
          snapshot.validation.typecheck +
          "; ESLint: " +
          snapshot.validation.eslint +
          "; formatação: " +
          snapshot.validation.formatting +
          ".",
        "- Sem publicação de aplicativo/escala, migração, importação ou execução de ações reais.",
      ]
    : []),
  "",
  "Reprodução local: node --import tsx scripts/preview-cfsd-t5.ts docs/evidencias/cfsd-conferencia-t5-2026-11-14.json docs/ESTAGIO_PREVIA_CFSD_T5_2026_11_14.md.",
  "",
];
const jsonPath = snapshotPath.replace("cfsd-conferencia-t5-", "cfsd-previa-t5-");
if (jsonPath === snapshotPath)
  throw new Error("Use um arquivo de conferência com prefixo cfsd-conferencia-t5-.");
writeFileSync(reportPath, lines.join("\n"));
writeFileSync(
  jsonPath,
  JSON.stringify(
    {
      checkedAt: snapshot.checkedAt,
      finalCheckedAt: snapshot.finalCheckedAt,
      ...preview,
      preservation: snapshot.preservation,
      validation: snapshot.validation,
    },
    null,
    2,
  ) + "\n",
);
process.stdout.write(JSON.stringify({ reportPath, jsonPath, ...preview.summary }) + "\n");
