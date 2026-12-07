/** Banco PostgreSQL descartável em memória. Não lê .env nem conecta a produção. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { testCfsdAbm } from "./test-internship-cfsd-abm-cases.mjs";
import { testCfsdT5History } from "./test-internship-cfsd-history-cases.mjs";

const runtime = process.env.CFO_MODALITY_TEST_RUNTIME || "/tmp/cfo-modality-db-runtime";
const require = createRequire(runtime ? resolve(runtime, "package.json") : import.meta.url);
const { PGlite } = require("@electric-sql/pglite");
const db = new PGlite();
const migrationRoot = new URL("../supabase/migrations/", import.meta.url);
const sql = (name) => readFile(new URL(name, migrationRoot), "utf8");
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
let checks = 0;
let nextId = 1000;
const check = (a, b, label) => {
  assert.deepEqual(a, b, label);
  checks++;
};
const scalar = async (query, args = []) => Object.values((await db.query(query, args)).rows[0])[0];
const deny = async (operation, codes = ["23514", "42501", "23505", "40001", "P0002"]) => {
  await assert.rejects(operation, (error) => codes.includes(error.code));
  checks++;
};
const actor = async (n, role = "authenticated") => {
  await db.exec(`reset role; set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [n ? id(n) : ""]);
};
const definition = (source, name) => {
  const start = source.search(new RegExp(`create(?: or replace)? function public\\.${name}\\(`));
  assert.ok(start >= 0, `Definição ausente: ${name}`);
  return source.slice(start, source.indexOf("$$;", start) + 3);
};

try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    -- Criptografia fictícia apenas para alcançar a guarda de convites da migração real.
    create schema extensions;
    create function extensions.gen_random_bytes(n integer) returns bytea language sql as $$select decode(repeat('ab',n),'hex')$$;
    create function extensions.digest(value text,algorithm text) returns bytea language sql as $$select decode(md5(value),'hex')$$;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table profiles(id uuid primary key references auth.users,role text,active boolean,student_id uuid);
    create table courses(id uuid primary key,code text);
    create table classes(id uuid primary key,course_id uuid,name text);
    create table students(id uuid primary key,class_id uuid,student_number integer,war_name text,
      full_name text,pelotao text default 'CFO I',course_status text default 'matriculado',deleted_at timestamptz,birth_date date);
    create function public.current_role() returns text language sql stable as
      $$select role from profiles where id=auth.uid() and active$$;
    create function public.current_student_id() returns uuid language sql stable as
      $$select student_id from profiles where id=auth.uid() and active$$;
    create table audit_logs(actor_id uuid,actor_role text,entity text,entity_id uuid,action text,
      before_data jsonb,after_data jsonb,reason text);
    create table duty_roles(id uuid primary key,code text,name text,sort_order integer);
    create table duty_rosters(id uuid primary key,class_id uuid,status text,period_start date,period_end date);
    create table duty_assignments(id uuid primary key,student_id uuid,roster_id uuid,role_id uuid,class_id uuid,duty_date date,status text);
    create table duty_permanence_services(roster_id uuid primary key,starts_at timestamptz,ends_at timestamptz,location text,uniform_code text);
    create table duty_impediments(id uuid primary key,student_id uuid,active boolean,starts_on date,ends_on date,affected_role_ids uuid[]);
    create table schedule_documents(id uuid primary key,class_id uuid,publication_status text);
    create table schedule_assignments(id uuid primary key,document_id uuid,student_id uuid,duty_date date,
      duty_function text,status text,published_at timestamptz default now());
    grant usage on schema auth,public to authenticated,anon;
    grant select on profiles,students,classes,courses to authenticated;
  `);
  await db.exec(await sql("0068_internship_foundation.sql"));
  await db.exec(await sql("0070_internship_module_administrators.sql"));
  await db.exec(await sql("0071_internship_weekend_hours.sql"));
  await db.exec(await sql("0069_internship_weekly_planning.sql"));
  await db.exec(await sql("0072_internship_ar_nomenclature.sql"));
  await db.exec(await sql("0073_internship_simplified_execution.sql"));
  await db.exec(await sql("0075_internship_operational_uniforms.sql"));
  await db.exec(await sql("0080_internship_evaluations.sql"));
  await db.exec(
    definition(await sql("0073_internship_simplified_execution.sql"), "internship_guard_shift"),
  );
  await db.exec(
    definition(await sql("0073_internship_simplified_execution.sql"), "internship_guard_execution"),
  );
  await db.exec(
    definition(await sql("0090_internship_24_hour_rest.sql"), "internship_check_assignment"),
  );
  const saturday = await sql("0091_internship_saturday_windows.sql");
  const instructionStart = saturday.indexOf("create table public.internship_instruction_blocks");
  await db.exec(saturday.slice(instructionStart, saturday.indexOf(");", instructionStart) + 2));
  const qtsStart = saturday.indexOf("-- A guarda central");
  await db.exec(saturday.slice(qtsStart, saturday.indexOf("end $$;", qtsStart) + 7));
  const rest = await sql("0106_internship_rest_rotation_limit.sql");
  await db.exec(
    rest.slice(0, rest.indexOf("create or replace function public.permanence_planning_context")),
  );
  await db.exec(await sql("0115_internship_birthday_protection.sql"));
  await db.exec(
    definition(
      await sql("0078_internship_active_cadets_only.sql"),
      "internship_coordination_workload",
    ),
  );
  await db.exec("grant select on schedule_assignments,schedule_documents to authenticated");
  for (const [n, role, active, student] of [
    [1, "coordenacao", true, null],
    [2, "aluno", true, 102],
    [3, "aluno", true, 103],
    [4, "secretaria", true, null],
    [5, "instrutor", true, null],
    [6, "coordenacao", false, null],
  ]) {
    await db.query("insert into auth.users values($1)", [id(n)]);
    await db.query("insert into profiles values($1,$2,$3,$4)", [
      id(n),
      role,
      active,
      student ? id(student) : null,
    ]);
  }
  await db.query("insert into courses values($1,'CFO-2026')", [id(7)]);
  await db.query("insert into classes values($1,$2,'CFO 2026.1')", [id(8), id(7)]);
  for (let n = 100; n < 130; n++)
    await db.query(
      "insert into students(id,class_id,student_number,war_name,full_name) values($1,$2,$3,$4,$4)",
      [id(n), id(8), n - 99, `Cadete ${n}`],
    );
  await db.query(
    "insert into internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,status,published_by,published_at) values($1,$2,'CFO I','Programa fictício',current_date-120,current_date+120,15000,15120,'publicado',$3,now())",
    [id(10), id(8), id(1)],
  );
  await db.query(
    "insert into internship_administrators(student_id,reason,created_by) values($1,'Delegação fictícia para teste',$2)",
    [id(102), id(1)],
  );
  await db.exec(await sql("20261114202845_internship_modality_catalog_leadership.sql"));
  await db.exec(await sql("20261114205359_internship_cfsd_leadership_activities.sql"));
  await db.exec(await sql("20261114230510_internship_cfsd_abm_reconciliation.sql"));
  await db.exec(definition(await sql("0081_internship_permanence.sql"),"permanence_planning_context"));
  await db.exec(`create function internship_planning_coverage(uuid) returns table(student_id uuid,activity_code text)
    language sql stable as $$select null::uuid,null::text where false$$;
    create table internship_lifeguard_windows(program_id uuid,shift_date date,starts_at timestamptz,ends_at timestamptz);
  `);
  const beach=await sql('20261115154212_internship_beach_mobilization_automatic_credit.sql');
  await db.exec(beach.slice(0,beach.indexOf('create function internship_private.guard_beach_authorization')));
  await actor(1);
  await scalar('select internship_initialize_cfo_2026()');
  const site=await scalar("select id from internship_sites where program_id=$1 and code='gbm_1'",[id(10)]);
  const week=await scalar("select (date_trunc('week',current_date)::date+14)::text");
  const past=await scalar("select (date_trunc('week',current_date)::date-21)::text");
  const oldShift=await scalar('select internship_schedule_gbm_from_template_uniform($1,$2,$3,$4,$5,$6,$7)',[id(10),'DU-USB-12',site,past,id(101),'Ten. Fictício','3A']);
  const oldAssignment=await scalar('select id from internship_assignments where shift_id=$1',[oldShift]);
  const oldStarts=await scalar('select starts_at::text from internship_shifts where id=$1',[oldShift]);
  const oldEnds=await scalar('select ends_at::text from internship_shifts where id=$1',[oldShift]);
  const oldRecord=await scalar('select internship_homologate_execution($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [oldAssignment,'integral',oldStarts,oldEnds,720,'Ten. Fictício','Ficha fictícia inicial',null,null,null]);
  const priorHash=await scalar('select md5(to_jsonb(r)::text) from internship_execution_records r where id=$1',[oldRecord]);
  await db.exec('reset role');
  await db.exec(await sql('20261115175633_internship_planning_projection_freshness.sql'));
  check(await scalar('select count(*)::int from internship_modality_limits'),0,'migration does not choose a real cadet');
  check(await scalar('select count(*)::int from internship_execution_records'),1,'migration adds no hours');
  check(await scalar("select has_function_privilege('authenticated','internship_publish_week(uuid,date,uuid,jsonb)','execute')"),false,'old API cannot bypass freshness');
  check(await scalar("select has_function_privilege('authenticated','internship_private.planning_fingerprint(uuid)','execute')"),false,'internal hash is private');
  await actor(1);
  const state=()=>scalar('select internship_planning_state($1)',[id(10)]);
  const first=await state();check(first.fingerprint.length,64,'opaque state hash');check(first.beachRule,null,'no standing rule is assumed');
  const limitArgs=[id(10),id(101),week,null,['usb','ar'],['gbm'],['guarda_vida'],'Determinação operacional fictícia da Coordenação',id(900)];
  const limit=()=>scalar('select internship_set_modality_limit($1,$2,$3,$4,$5,$6,$7,$8,$9)',limitArgs);
  const limitId=await limit();check(await limit(),limitId,'limit registration is idempotent');
  const limited=await state();check(limited.fingerprint!==first.fingerprint,true,'operational direction invalidates previews');
  check(JSON.stringify(limited).includes('Determinação operacional fictícia'),false,'manager snapshot has no private reason');
  await deny(()=>scalar('select internship_schedule_gbm_from_template_uniform($1,$2,$3,$4,$5,$6,$7)',[id(10),'DU-USB-12',site,week,id(101),'Ten. Fictício','3A']));
  check(await scalar('select status from internship_shifts where id=$1',[oldShift]),'publicado','old published GBM remains');
  check(await scalar('select md5(to_jsonb(r)::text) from internship_execution_records r where id=$1',[oldRecord]),priorHash,'old hours remain immutable');
  const lines=[{date:week,templateCode:'DU-USB-12',siteId:site,studentId:id(104),supervisorName:'Ten. Fictício',uniformCode:'3A'}];
  const publish=(request,fingerprint,items=lines)=>scalar('select internship_publish_week_checked($1,$2,$3,$4,$5)',[id(10),week,request,JSON.stringify(items),fingerprint]);
  await deny(()=>publish(id(910),first.fingerprint));
  check(await scalar('select count(*)::int from internship_shifts'),1,'stale snapshot publishes no shift');
  await deny(()=>publish(id(910),'0'.repeat(64)));
  await deny(()=>publish(id(910),null));
  const beforeHours=await state();
  const correctedEnds=await scalar("select $1::timestamptz-interval '1 hour'",[oldEnds]);
  await scalar('select internship_homologate_execution($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[oldAssignment,'parcial',oldStarts,correctedEnds,660,'Ten. Fictício','Retificação fictícia',null,true,'Retificação fictícia autorizada']);
  await deny(()=>publish(id(911),beforeHours.fingerprint));
  check(await scalar('select count(*)::int from internship_shifts'),1,'hours changed: all publication is refused');
  const current=await state();
  const published=await publish(id(912),current.fingerprint);
  check(published.length,1,'fresh snapshot uses real existing publisher');
  check(await publish(id(912),current.fingerprint),published,'replay succeeds after own publication invalidates fingerprint');
  check(await scalar('select count(*)::int from internship_shifts'),2,'replay does not duplicate commitments');
  await deny(()=>publish(id(912),current.fingerprint,[{...lines[0],studentId:id(105)}]));
  await deny(()=>scalar('select internship_publish_week($1,$2,$3,$4)',[id(10),week,id(913),JSON.stringify(lines)]));
  // A valid first item followed by a blocked GBM must roll the entire batch back.
  const site2=await scalar("select id from internship_sites where program_id=$1 and code='gbm_2'",[id(10)]);
  const beforeBatch=await state();
  await deny(()=>publish(id(914),beforeBatch.fingerprint,[{...lines[0],siteId:site2,studentId:id(106)},{...lines[0],templateCode:'DU-AR-12',siteId:site2,studentId:id(101)}]));
  check(await scalar('select count(*)::int from internship_shifts'),2,'blocked second item rolls back first item');
  await actor(2);const delegated=await state();check(delegated.fingerprint.length,64,'delegated manager may read state');
  await deny(limit);
  await deny(()=>db.query('update internship_modality_limits set active=false where id=$1',[limitId]).then(result=>{if(result.affectedRows===0)throw Object.assign(Error('RLS'),{code:'42501'});}));
  await actor(3);await deny(state);await actor(6);await deny(state);await actor(null,'anon');await deny(state);
  await actor(1);
  await db.exec('reset role');
  await db.query("insert into internship_beach_credit_authorizations(program_id,effective_on,mobilization_minutes,demobilization_minutes,reference,authorized_by,request_id) values($1,current_date,30,30,'Regra fictícia de praia autorizada para teste',$2,$3)",[id(10),id(1),id(920)]);
  await actor(1);const withBeach=await state();check(withBeach.beachRule.mobilizationMinutes,30,'standing rule is exposed as a projection');
  check(withBeach.fingerprint!==beforeBatch.fingerprint,true,'beach authorization invalidates old projections');
  check(await scalar('select count(*)::int from internship_execution_records'),2,'projection does not credit hours');
  const beachDate=await scalar("select ($1::date+5)::text",[week]);
  const beachPlan=await scalar('select internship_schedule_lifeguard_day($1,$2,$3,$4,$5)',[id(10),beachDate,[101,110,111,112,113].map(id),'Documento fictício de praia','Ten. Fictício']);
  check(await scalar('select count(*)::int from internship_shifts where operation_plan_id=$1',[beachPlan]),5,'restricted cadet remains eligible for beach');
  const beachAssignment=await scalar('select a.id from internship_assignments a join internship_shifts sh on sh.id=a.shift_id where sh.operation_plan_id=$1 and a.student_id=$2',[beachPlan,id(101)]);
  check(Boolean(beachAssignment),true,'priority direction does not block compatible beach');
  // The owner lock is reentrant: writes made by the guarded publisher can proceed.
  await db.exec('begin');await scalar('select pg_advisory_xact_lock(707426,20261115)');
  await db.query('update internship_modality_limits set active=false where id=$1',[limitId]);await db.exec('rollback');
  check(await scalar('select active from internship_modality_limits where id=$1',[limitId]),true,'rollback preserves temporary direction');
  await db.exec('reset role');
  check(await scalar('select count(*)::int from audit_logs where entity=\'internship_modality_limits\''),1,'direction is audited once');
  await actor(2);await deny(()=>scalar('select internship_end_modality_limit($1,$2)',[limitId,'Encerramento fictício pela Coordenação']));
  await actor(1);const priorEnd=await state();
  check(await scalar('select internship_end_modality_limit($1,$2)',[limitId,'Encerramento fictício pela Coordenação']),limitId,'coordination can end temporary direction');
  check((await state()).modalityLimits,[],'ended direction is removed from planning');
  check((await state()).fingerprint!==priorEnd.fingerprint,true,'ending direction invalidates previews');
  const endedAt=await scalar('select updated_at::text from internship_modality_limits where id=$1',[limitId]);
  await scalar('select internship_end_modality_limit($1,$2)',[limitId,'Encerramento fictício pela Coordenação']);
  check(await scalar('select updated_at::text from internship_modality_limits where id=$1',[limitId]),endedAt,'ending direction twice does not alter history');
  const resumed=await scalar('select internship_schedule_gbm_from_template_uniform($1,$2,$3,$4,$5,$6,$7)',[id(10),'DU-AR-12',site2,week,id(101),'Ten. Fictício','3A']);
  check(Boolean(resumed),true,'GBM eligibility resumes after explicit end');
  check(await scalar('select md5(to_jsonb(r)::text) from internship_execution_records r where id=$1',[oldRecord]),priorHash,'prior execution remains byte-identical after all planning operations');
  console.log(JSON.stringify({checks,database:'Disposable PostgreSQL',productionWrites:0}));
} finally { await db.close(); }
