/** Reproduz a regressão CFSD e os casos da selva em PostgreSQL descartável. */
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const base = new URL('./test-internship-cfsd-t4-db.mjs',import.meta.url);
const temporary = new URL('./.tmp-test-selva-runner.mjs',import.meta.url);
let source = await readFile(base,'utf8');
source = 'import { testSelva } from "./test-internship-cfsd-t4-selva-cases.mjs";\n'+source;
const marker = '  console.log(\n    JSON.stringify';
if (source.split(marker).length !== 2) throw new Error('O executor base mudou; revise a integração.');
const extra = `
  await db.exec("reset role");
  await db.exec(\`create function public.internship_specific_rest_allowed(uuid,uuid,uuid) returns boolean language sql as 'select false'\`);
  await db.exec(\`do $patch$ declare d text; n text:=$n$      and not public.internship_cfsd_t5_history_rest_allowed(p_student_id,p_shift_id,a.id)$n$; begin d:=pg_get_functiondef('public.internship_check_assignment(uuid,uuid,uuid,text)'::regprocedure); execute replace(d,n,n||E'\\\\n      and not public.internship_specific_rest_allowed(p_student_id,p_shift_id,a.id)'); end $patch$;\`);
  await db.exec(await sql("20261203122636_internship_cfsd_t4_selva_20261129.sql"));
  await testSelva({db,id,actor,scalar,check,deny});
  await db.exec("reset role");
  const selvaBatch=await readFile(new URL('./register-homologate-cfsd-t4-selva-2026-11-29.sql',import.meta.url),'utf8');
  const selvaBlock=selvaBatch.slice(selvaBatch.indexOf('do $batch$'),selvaBatch.indexOf('$batch$;')+8).replace("begin\\n if not public.internship_cfsd_can_manage()", "begin\\n return;\\n if not public.internship_cfsd_can_manage()");
  await db.exec(selvaBlock);check(true,true,'lote real compilado sem dados de produção');
`;
await writeFile(temporary,source.replace(marker,()=>extra+marker),{flag:'wx'});
try {
  const result=spawnSync(process.execPath,[temporary.pathname],{stdio:'inherit',env:process.env});
  if(result.error) throw result.error;
  process.exitCode=result.status ?? 1;
} finally {
  await unlink(temporary);
}
