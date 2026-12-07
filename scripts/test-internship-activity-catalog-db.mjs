/** Executa somente PostgreSQL descartável em memória; não lê credenciais nem acessa produção. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const runtime = process.env.CFO_MODALITY_TEST_RUNTIME;
const require = createRequire(runtime ? resolve(runtime, "package.json") : import.meta.url);
const { PGlite } = require("@electric-sql/pglite");
const db = new PGlite();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const migrations = new URL("../supabase/migrations/", import.meta.url);
const foundation = await readFile(new URL("0068_internship_foundation.sql", migrations), "utf8");
const weekend = await readFile(new URL("0071_internship_weekend_hours.sql", migrations), "utf8");
const migration = await readFile(
  new URL("20261114202845_internship_modality_catalog_leadership.sql", migrations),
  "utf8",
);
const functionSql = (source, name) => {
  const expression = new RegExp(`create(?: or replace)? function public\\.${name}\\(`);
  const start = source.search(expression);
  assert.ok(start >= 0, `Função real não encontrada: ${name}`);
  return source.slice(start, source.indexOf("$$;", start) + 3);
};
let checks = 0;
const check = (a, b, message) => {
  assert.deepEqual(a, b, message);
  checks++;
};
const scalar = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
const deny = async (operation, codes = ["23514", "42501", "23505", "40001"]) => {
  await assert.rejects(operation, (error) => codes.includes(error.code));
  checks++;
};
const actor = async (n, role = "authenticated") => {
  await db.exec(`reset role; set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [n ? id(n) : ""]);
};
const row = async (activityId) =>
  scalar("select to_jsonb(a) from internship_activity_types a where id=$1", [activityId]);
const save = async (changes = {}) => {
  const input = {
    activityId: null,
    programId: id(10),
    code: "missao_escola",
    name: "Missão Escola",
    description: "Atividade supervisionada fictícia",
    axis: "lideranca",
    minutes: 720,
    requiresPlan: true,
    active: true,
    expected: null,
    ...changes,
  };
  return scalar("select internship_save_activity_type($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [
    input.activityId,
    input.programId,
    input.code,
    input.name,
    input.description,
    input.axis,
    input.minutes,
    input.requiresPlan,
    input.active,
    input.expected,
  ]);
};
const edit = async (before, changes = {}) =>
  save({
    activityId: before.id,
    programId: before.program_id,
    code: before.code,
    name: before.name,
    description: before.description,
    axis: before.training_axis,
    minutes: before.default_minutes,
    requiresPlan: before.requires_operation_plan,
    active: before.active,
    expected: before,
    ...changes,
  });
const services = () =>
  scalar(`select jsonb_build_object(
  'shifts',(select jsonb_agg(to_jsonb(s) order by id) from internship_shifts s),
  'assignments',(select jsonb_agg(to_jsonb(a) order by id) from internship_assignments a),
  'execution',(select jsonb_agg(to_jsonb(e) order by id) from internship_execution_records e))`);

try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table profiles(id uuid primary key, role text, active boolean, delegated boolean default false);
    create table courses(id uuid primary key, code text);
    create table classes(id uuid primary key, course_id uuid, name text);
    create table internship_programs(id uuid primary key, class_id uuid, course_phase text, status text);
    create table internship_shifts(id uuid primary key, activity_type_id uuid, status text, starts_at timestamptz);
    create table internship_assignments(id uuid primary key, shift_id uuid, student_id uuid, status text);
    create table internship_execution_records(id uuid primary key, assignment_id uuid, approved_minutes integer);
    create table audit_logs(actor_id uuid, actor_role text, entity text, entity_id uuid,
      action text, before_data jsonb, after_data jsonb, reason text);
    create function public.current_role() returns text language sql stable as
      $$select role from profiles where id=auth.uid() and active$$;
    create function internship_has_role(roles text[]) returns boolean language sql stable as
      $$select exists(select 1 from profiles where id=auth.uid() and active
        and (role=any(roles) or (delegated and 'coordenacao'=any(roles))))$$;
  `);
  const tableStart = foundation.indexOf("create table public.internship_activity_types (");
  await db.exec(
    foundation.slice(
      tableStart,
      foundation.indexOf("create table public.internship_sites", tableStart),
    ),
  );
  await db.exec(functionSql(weekend, "internship_guard_catalog"));
  await db.exec(functionSql(foundation, "internship_audit_change"));
  await db.exec(`
    alter table internship_activity_types enable row level security;
    grant usage on schema public,auth to authenticated,anon;
    grant select on profiles,internship_programs,internship_shifts to authenticated;
    grant update on internship_programs to authenticated;
    grant select,insert,update,delete on internship_activity_types to authenticated;
    create policy internship_activities_admin_read on internship_activity_types for select to authenticated
      using(internship_has_role(array['coordenacao','secretaria']));
    create policy internship_activities_coord_write on internship_activity_types for all to authenticated
      using(internship_has_role(array['coordenacao'])) with check(internship_has_role(array['coordenacao']));
    create trigger internship_activity_catalog_guard before update or delete on internship_activity_types
      for each row execute function internship_guard_catalog();
  `);
  for (const [n, role, active, delegated] of [
    [1, "coordenacao", true, false],
    [2, "aluno", true, true],
    [3, "aluno", true, false],
    [4, "secretaria", true, false],
    [5, "instrutor", true, false],
    [6, "coordenacao", false, false],
  ])
    await db.query("insert into profiles values($1,$2,$3,$4)", [id(n), role, active, delegated]);
  await db.query("insert into courses values($1,'CFO-2026')", [id(7)]);
  await db.query("insert into classes values($1,$2,'CFO 2026.1')", [id(8), id(7)]);
  for (const [n, phase, status] of [
    [10, "CFO I", "publicado"],
    [11, "CFO II", "rascunho"],
    [12, "CFO III", "encerrado"],
  ])
    await db.query("insert into internship_programs values($1,$2,$3,$4)", [
      id(n),
      id(8),
      phase,
      status,
    ]);
  await db.query(
    "insert into internship_activity_types(id,program_id,code,name,training_axis,default_minutes) values($1,$2,'usb','USB','aph',720)",
    [id(20), id(10)],
  );
  await db.query(
    "insert into internship_shifts values($1,$2,'publicado','2026-10-26T18:00:00-03:00')",
    [id(30), id(20)],
  );
  await db.query("insert into internship_assignments values($1,$2,$3,'prevista')", [
    id(31),
    id(30),
    id(3),
  ]);
  await db.query("insert into internship_execution_records values($1,$2,720)", [id(32), id(31)]);
  const beforeServices = await services();
  await db.exec(migration);
  const cfsd = await scalar(
    "select to_jsonb(a) from internship_activity_types a where code='apoio_ao_cfsd'",
  );
  check(
    [cfsd.training_axis, cfsd.default_minutes, cfsd.program_id],
    ["lideranca", 720, id(10)],
    "semente CFSD no programa inicial",
  );
  check(
    cfsd.description.includes("exclusivamente o apoio ao CFSD"),
    true,
    "alcance exclusivo documentado",
  );
  check(
    await scalar("select count(*)::int from internship_activity_types where code='apoio_ao_cfsd'"),
    1,
    "não cria modalidades em todos os programas",
  );
  check(
    await row(id(20)),
    {
      id: id(20),
      program_id: id(10),
      code: "usb",
      name: "USB",
      training_axis: "aph",
      default_minutes: 720,
      requires_operation_plan: false,
      active: true,
      description: "",
    },
    "preserva definição operacional existente",
  );

  for (const n of [null, 2, 3, 4, 5, 6]) {
    await actor(n);
    await deny(() => save());
  }
  await actor(null, "anon");
  await deny(() => save());
  await actor(2);
  await deny(() =>
    db.query(
      "insert into internship_activity_types(program_id,code,name,training_axis,default_minutes) values($1,'atalho','Atalho','lideranca',720)",
      [id(10)],
    ),
  );
  check(
    (
      await db.query("update internship_activity_types set active=false where id=$1 returning id", [
        id(20),
      ])
    ).rows.length,
    0,
    "delegado não altera catálogo por acesso direto",
  );

  await actor(1);
  const newId = await save();
  check(
    (await row(newId)).training_axis,
    "lideranca",
    "Coordenação cria modalidade sem nomes fixos",
  );
  for (const changes of [
    { name: " missão escola ", code: "outro" },
    { code: "missao_escola", name: "Outra missão" },
  ])
    await deny(() => save(changes));
  for (const changes of [
    { axis: "desconhecida" },
    { axis: null },
    { minutes: 0 },
    { minutes: 4321 },
    { active: null },
    { name: "" },
    { programId: id(12) },
  ])
    await deny(() => save({ code: "invalid", name: "Inválida", ...changes }));
  let current = await row(newId);
  await edit(current, { name: "Missão Escola revisada", minutes: 1440 });
  check((await row(newId)).default_minutes, 1440, "duração editável antes do uso");
  await deny(() => edit(current, { name: "Edição desatualizada" }), ["40001"]);
  current = await row(newId);
  await deny(() => edit(current, { programId: id(11) }));
  await deny(() =>
    db.query("update internship_activity_types set code='codigo_alterado' where id=$1", [newId]),
  );
  await deny(() =>
    db.query("update internship_activity_types set program_id=$1 where id=$2", [id(11), newId]),
  );
  await deny(() => db.query("delete from internship_activity_types where id=$1", [newId]));
  const used = await row(id(20));
  for (const changes of [
    { name: "USB alterada" },
    { axis: "lideranca" },
    { minutes: 1440 },
    { description: "Novo alcance" },
  ])
    await deny(() => edit(used, changes));
  await edit(used, { active: false });
  check((await row(id(20))).active, false, "desativa sem reescrever o histórico");
  await deny(() => edit(used, { active: true }), ["40001"]);
  await edit(await row(id(20)), { active: true });
  await deny(() =>
    db.query(
      "insert into internship_activity_types(program_id,code,name,training_axis,default_minutes) values($1,'encerrado','Encerrado','lideranca',720)",
      [id(12)],
    ),
  );
  await db.exec("reset role");
  check(await services(), beforeServices, "escalas, participações e horas permanecem idênticas");
  check(
    await scalar(
      "select count(*)::int from audit_logs where entity='internship_activity_types' and entity_id=$1",
      [newId],
    ),
    2,
    "criação e edição auditadas",
  );
  check(
    await scalar("select prosecdef from pg_proc where proname='internship_save_activity_type'"),
    false,
    "RPC sujeito a RLS",
  );
  check(
    await scalar(
      "select has_function_privilege('anon','public.internship_save_activity_type(uuid,uuid,text,text,text,text,integer,boolean,boolean,jsonb)','EXECUTE')",
    ),
    false,
    "RPC inacessível anonimamente",
  );
  console.log(
    JSON.stringify({
      checks,
      result: "passed",
      database: "PostgreSQL descartável em memória",
      productionWrites: 0,
    }),
  );
} finally {
  await db.close();
}
