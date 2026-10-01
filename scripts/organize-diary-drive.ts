/**
 * Organiza a pasta privada de fotos já configurada. Não lê os bytes das fotos.
 * pnpm exec tsx scripts/organize-diary-drive.ts                 # plano sem alterações
 * pnpm exec tsx scripts/organize-diary-drive.ts --apply         # cria pastas dos cadetes
 * pnpm exec tsx scripts/organize-diary-drive.ts --apply --move-existing
 * Só mover relatos depois de publicar a versão que lê ambas as estruturas.
 */
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import { execFileSync } from "node:child_process";
import { z } from "zod";
import {
  ensureDiaryCadetFolder,
  listDiaryPhotos,
  listLegacyDiaryPhotoEntryIds,
  organizeDiaryPhotoEntry,
} from "../src/modules/internship-management/infrastructure/diaryPhotosDrive";

async function main() {
  const args = new Set(process.argv.slice(2));
  if ([...args].some((arg) => !["--apply", "--move-existing"].includes(arg)))
    throw new Error("Argumento desconhecido");
  if (args.has("--move-existing") && !args.has("--apply"))
    throw new Error("Use --apply para mover relatos");
  // Usa o CLI já autenticado e confere o vínculo antes de qualquer leitura administrativa.
  if (readFileSync("supabase/.temp/project-ref", "utf8").trim() !== "waspsdnnxbpdwnyeqtxb")
    throw new Error("Projeto Supabase inesperado");
  const env = dotenv.parse(readFileSync(".env.diary-photos.local"));
  for (const [key, value] of Object.entries(env))
    if (key.startsWith("DIARY_PHOTOS_")) process.env[key] = value;
  // Lê apenas identidade operacional e IDs; nenhum conteúdo de relato ou foto.
  const sql = `with cadets as (
    select id, war_name, student_number, is_test from public.students
    where deleted_at is null and (course_status = 'matriculado' or is_test)
  ) select
    (select coalesce(json_agg(c order by student_number), '[]') from cadets c) as cadets,
    (select coalesce(json_agg(e order by id), '[]') from (
      select id, student_id from public.internship_diary_entries
      where student_id in (select id from cadets)
    ) e) as entries`;
  const raw = execFileSync(
    "pnpm",
    ["exec", "supabase", "db", "query", "--linked", "--output", "json", sql],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const response = z
    .object({
      rows: z
        .array(
          z.object({
            cadets: z.array(
              z.object({
                id: z.string().uuid(),
                war_name: z.string().nullable(),
                student_number: z.number().nullable(),
                is_test: z.boolean(),
              }),
            ),
            entries: z.array(z.object({ id: z.string().uuid(), student_id: z.string().uuid() })),
          }),
        )
        .length(1),
    })
    .parse(JSON.parse(raw));
  const { cadets: students, entries } = response.rows[0]!;
  if (!students.length) throw new Error("Nenhum cadete encontrado no projeto esperado");
  const legacyIds = new Set(await listLegacyDiaryPhotoEntryIds());
  const legacyEntries = entries.filter((entry) => legacyIds.has(entry.id));
  const unmatchedLegacy = [...legacyIds].filter(
    (id) => !entries.some((entry) => entry.id === id),
  ).length;
  console.log(
    JSON.stringify({
      mode: args.has("--apply") ? "apply" : "plan",
      cadets: students.filter((s) => !s.is_test).length,
      testAccounts: students.filter((s) => s.is_test).length,
      entries: entries.length,
      legacyEntries: legacyEntries.length,
      unmatchedLegacy,
      moveExisting: args.has("--move-existing"),
    }),
  );
  if (!args.has("--apply")) return;
  const cadets = new Map(
    students.map((student) => [
      student.id,
      { id: student.id, warName: student.war_name, studentNumber: student.student_number },
    ]),
  );
  let folders = 0;
  for (const cadet of cadets.values()) {
    await ensureDiaryCadetFolder(cadet);
    folders += 1;
  }
  let verifiedEntries = 0;
  let preservedPhotos = 0;
  if (args.has("--move-existing"))
    for (const row of legacyEntries) {
      const entry = { id: row.id, studentId: row.student_id };
      const before = (await listDiaryPhotos(entry)).map((photo) => photo.id).sort();
      await organizeDiaryPhotoEntry(entry, cadets.get(row.student_id)!);
      const after = (await listDiaryPhotos(entry)).map((photo) => photo.id).sort();
      if (JSON.stringify(before) !== JSON.stringify(after))
        throw new Error("Fotos divergem após reorganizar; interrompido para conferência");
      preservedPhotos += after.length;
      verifiedEntries += 1;
    }
  if (args.has("--move-existing")) {
    const remaining = await listLegacyDiaryPhotoEntryIds();
    if (remaining.some((id) => legacyEntries.some((entry) => entry.id === id)))
      throw new Error("Ainda há relatos conhecidos na raiz; confira antes de repetir");
  }
  console.log(
    JSON.stringify({ foldersReady: folders, verifiedEntries, preservedPhotos, unmatchedLegacy }),
  );
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falha ao organizar o Drive");
  process.exitCode = 1;
});
