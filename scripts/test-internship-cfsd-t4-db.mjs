import { testT4 } from "./test-internship-cfsd-t4-cases.mjs";
/** Banco PostgreSQL descartável em memória. Não lê .env nem conecta a produção. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { testCfsdAbm } from "./test-internship-cfsd-abm-cases.mjs";
import { testCfsdT5History } from "./test-internship-cfsd-history-cases.mjs";

const runtime = process.env.CFO_MODALITY_TEST_RUNTIME;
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
const deny = async (operation, codes = ["23514", "42501", "23505", "40001"]) => {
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
    create role anon; create role authenticated;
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
  const protectedGuards = [
    "internship_check_assignment",
    "internship_guard_shift",
    "internship_guard_execution",
    "internship_assert_rest_frequency",
    "internship_homologate_execution",
  ];
  const guardHashes = async () =>
    (
      await db.query(
        "select proname,md5(prosrc) hash from pg_proc where proname=any($1) order by proname",
        [protectedGuards],
      )
    ).rows;
  const beforeGuards = await guardHashes();
  await db.exec(await sql("20261114230510_internship_cfsd_abm_reconciliation.sql"));
  check(
    await guardHashes(),
    beforeGuards,
    "guardas anteriores de escala, descanso e homologação não foram reescritas",
  );
  check(
    await scalar("select count(*)::int from internship_cfsd_abm_links"),
    0,
    "a migração não cria vínculos reais",
  );
  check(
    await scalar("select count(*)::int from internship_cfsd_abm_executions"),
    0,
    "a migração não lança crédito",
  );
  const base = await scalar("select (current_date-60)::text");
  const day = (offset) =>
    new Date(Date.parse(`${base}T12:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
  const time = (offset, hour = 18) => `${day(offset)}T${String(hour).padStart(2, "0")}:00:00-03:00`;
  const addHours = (instant, hours) =>
    new Date(Date.parse(instant) + hours * 3600000).toISOString();
  const activity = (changes = {}) => {
    const x = {
      request: id(nextId++),
      title: `Atividade fictícia ${nextId}`,
      location: "Academia fictícia",
      start: day(-20),
      end: day(90),
      ...changes,
    };
    return scalar("select internship_cfsd_create_activity($1,$2,$3,$4,$5,$6,$7,$8)", [
      id(10),
      x.request,
      x.title,
      x.location,
      x.start,
      x.end,
      "Ordem fictícia de apoio T5",
      "Cap. Exemplo",
    ]);
  };
  const turn = (activityId, changes = {}) => {
    const x = {
      request: id(nextId++),
      start: time(0),
      end: time(1, 6),
      mission: "Acompanhamento noturno CFSD T5",
      students: [id(101)],
      sources: [],
      ...changes,
    };
    return scalar("select internship_cfsd_create_turn($1,$2,$3,$4,$5,$6,$7)", [
      activityId,
      x.request,
      x.start,
      x.end,
      x.mission,
      x.students,
      x.sources,
    ]);
  };
  const decide = (turnId, status = "publicado") =>
    scalar("select internship_cfsd_set_turn_status($1,'rascunho',$2,$3)", [
      turnId,
      status,
      "Conferência fictícia de teste",
    ]);
  const participant = (turnId, student = 101) =>
    scalar("select id from internship_assignments where shift_id=$1 and student_id=$2", [
      turnId,
      id(student),
    ]);
  const approve = (assignment, changes = {}) => {
    const x = {
      expected: null,
      attendance: "integral",
      start: time(0),
      end: time(1, 6),
      minutes: 720,
      reference: "Atesto fictício de execução",
      reason: null,
      ...changes,
    };
    return scalar("select internship_cfsd_homologate($1,$2,$3,$4,$5,$6,$7,$8,$9)", [
      assignment,
      x.expected,
      x.attendance,
      x.start,
      x.end,
      x.minutes,
      "Cap. Exemplo",
      x.reference,
      x.reason,
    ]);
  };
  const workload = (student = 101) =>
    scalar(
      "select jsonb_build_object('approved',approved_minutes,'performed',performed_minutes,'reserved',reserved_minutes) from internship_leadership_workload($1) where student_id=$2",
      [id(10), id(student)],
    );
  const countServices = () =>
    scalar(
      "select jsonb_build_array((select count(*) from internship_shifts),(select count(*) from internship_assignments),(select count(*) from internship_execution_records))",
    );

  // Serviço GBM pré-existente inteiramente fictício; deve ficar idêntico após toda a entrega.
  await db.query(
    "insert into internship_activity_types(id,program_id,code,name,training_axis,default_minutes) values($1,$2,'usb','USB','aph',720)",
    [id(20), id(10)],
  );
  await db.query(
    "insert into internship_sites(id,program_id,site_type,code,name,gbm_number) values($1,$2,'gbm','gbm_teste','GBM fictício',1)",
    [id(21), id(10)],
  );
  await db.query(
    "insert into internship_resources(id,site_id,code,display_name,resource_type) values($1,$2,'usb_teste','USB fictícia','usb')",
    [id(22), id(21)],
  );
  await db.query(
    "insert into internship_shifts(id,program_id,activity_type_id,site_id,resource_id,starts_at,ends_at,capacity,status,published_by,published_at,created_by) values($1,$2,$3,$4,$5,$6,$7,1,'publicado',$8,now(),$8)",
    [id(23), id(10), id(20), id(21), id(22), time(-10), time(-9, 6), id(1)],
  );
  await db.query(
    "insert into internship_assignments(id,shift_id,student_id,created_by) values($1,$2,$3,$4)",
    [id(24), id(23), id(100), id(1)],
  );
  const oldSnapshot = () =>
    scalar(
      "select jsonb_build_array((select to_jsonb(s) from internship_shifts s where id=$1),(select to_jsonb(a) from internship_assignments a where id=$2))",
      [id(23), id(24)],
    );
  const beforeOld = await oldSnapshot();
  for (const n of [null, 2, 3, 4, 5, 6]) {
    await actor(n);
    await deny(() => activity());
    await deny(() => scalar("select internship_cfsd_context($1)", [id(10)]));
  }
  await actor(null, "anon");
  await deny(() => activity());
  await actor(1);
  const request = id(nextId++);
  const main = await activity({ request, title: "Semana Zero T5 fictícia" });
  check(
    await activity({ request, title: "Semana Zero T5 fictícia" }),
    main,
    "reenvio da atividade é idempotente",
  );
  await deny(() => activity({ request, title: "Outro conteúdo" }), ["40001"]);
  await deny(() => activity({ title: "Semana Zero T5 fictícia" }), ["23505"]);
  await deny(() => activity({ start: day(3), end: day(2) }));
  await deny(() => activity({ start: day(-200) }));
  await deny(() =>
    scalar(
      "select internship_cfsd_create_activity(null,$1,'Título','Local',current_date,current_date,'Ordem fictícia','Cap. Exemplo')",
      [id(nextId++)],
    ),
  );
  check(await countServices(), [1, 1, 0], "atividade não cria escala, participação ou crédito");
  const turnRequest = id(nextId++);
  const first = await turn(main, { request: turnRequest, students: [id(101), id(104)] });
  check(
    await turn(main, { request: turnRequest, students: [id(104), id(101)] }),
    first,
    "reenvio do turno independe da ordem dos cadetes",
  );
  await deny(
    () =>
      turn(main, {
        request: turnRequest,
        mission: "Missão alterada",
        students: [id(101), id(104)],
      }),
    ["40001"],
  );
  await deny(() => turn(main, { students: [id(101), id(101)] }));
  await deny(() => turn(main, { students: [] }));
  await deny(() => turn(main, { start: time(4), end: time(3) }));
  await deny(() => turn(main, { start: time(4), end: time(8) }));
  await deny(() => turn(main, { start: time(-30), end: time(-29) }));
  check(
    await workload(),
    { approved: 0, performed: 0, reserved: 0 },
    "rascunho não reserva nem concede horas",
  );
  await decide(first);
  check(
    await workload(),
    { approved: 0, performed: 0, reserved: 720 },
    "confirmação reserva 12h por cadete",
  );
  await deny(() => decide(first), ["40001"]);
  const a = await participant(first);
  const root = await approve(a);
  check(
    await workload(),
    { approved: 720, performed: 720, reserved: 0 },
    "homologação encerra a reserva e concede 12h",
  );
  check(
    await scalar(
      "select validated_minutes::int from internship_coordination_workload($1) where student_id=$2",
      [id(10), id(101)],
    ),
    720,
    "horas incluídas no total curricular existente",
  );
  await deny(() => approve(a), ["40001"]);
  await deny(() =>
    approve(a, {
      expected: root,
      start: time(0, 19),
      minutes: 720,
      reason: "Não pode exceder execução",
    }),
  );
  await deny(() =>
    approve(a, { expected: root, start: time(0, 17), minutes: 780, reason: "Fora do turno" }),
  );
  await deny(() =>
    approve(a, {
      expected: root,
      attendance: "falta",
      start: null,
      end: null,
      minutes: 1,
      reason: "Não pode conceder horas",
    }),
  );
  const corrected = await approve(a, {
    expected: root,
    attendance: "parcial",
    start: time(0, 20),
    minutes: 600,
    reason: "Correção fictícia da apresentação",
  });
  check(
    await workload(),
    { approved: 600, performed: 600, reserved: 0 },
    "correção mantém apenas o crédito vigente",
  );
  check(
    await scalar("select count(*)::int from internship_execution_records where assignment_id=$1", [
      a,
    ]),
    2,
    "preserva a versão original",
  );
  check(
    await scalar(
      "select sum(approved_minutes)::int from internship_official_workload where assignment_id=$1",
      [a],
    ),
    600,
    "fonte oficial não duplica versões",
  );
  await deny(() => approve(a, { expected: root, minutes: 0, reason: "Estado antigo" }), ["40001"]);
  const zero = await approve(a, {
    expected: corrected,
    attendance: "dispensa",
    start: null,
    end: null,
    minutes: 0,
    reason: "Dispensa fictícia corrigida",
  });
  check(
    await workload(),
    { approved: 0, performed: 0, reserved: 0 },
    "dispensa com zero encerra reserva sem manter crédito antigo",
  );
  await approve(a, {
    expected: zero,
    attendance: "parcial",
    start: time(0, 20),
    minutes: 600,
    reason: "Restauração comprovada no atesto",
  });
  await actor(2);
  await deny(() => approve(a));
  await deny(() => turn(main, { start: time(5), end: time(6, 6) }));
  await deny(() => decide(first, "cancelado"));
  await actor(3);
  check(
    (await db.query("select student_id from internship_leadership_workload($1)", [id(10)])).rows,
    [{ student_id: id(103) }],
    "cadete consulta somente seu subtotal",
  );
  await actor(4);
  await deny(() => workload());
  await actor(1);
  // Avaliação técnica não pode ser criada nem por uma rota antiga.
  await deny(() =>
    scalar("select internship_create_evaluation_invite($1,'Cap. Exemplo','contato fictício')", [a]),
  );
  const countsBefore = await countServices();
  await deny(() => turn(main, { start: time(-9, 18), end: time(-8, 6), students: [id(100)] }));
  check(await countServices(), countsBefore, "falha de descanso reverte o turno inteiro");
  // 24h e fim de semana têm minutos reais, sem multiplicadores.
  const other = await activity({ title: "Fins de semana fictícios" });
  const saturdayOffset = 5 + ((6 - new Date(`${day(5)}T12:00:00Z`).getUTCDay() + 7) % 7);
  const long = await turn(other, {
    start: time(saturdayOffset, 6),
    end: time(saturdayOffset + 1, 6),
    students: [id(105)],
  });
  await decide(long);
  await approve(await participant(long, 105), {
    start: time(saturdayOffset, 6),
    end: time(saturdayOffset + 1, 6),
    minutes: 1440,
  });
  check(
    await workload(105),
    { approved: 1440, performed: 1440, reserved: 0 },
    "fim de semana de 24h conta 1440 minutos",
  );
  const future = await turn(other, { start: time(70, 6), end: time(70, 18), students: [id(106)] });
  await decide(future);
  await deny(async () =>
    approve(await participant(future, 106), { start: time(70, 6), end: time(70, 18) }),
  );
  const discarded = await turn(other, {
    start: time(15, 6),
    end: time(15, 18),
    students: [id(107)],
  });
  await decide(discarded, "cancelado");
  check(
    await workload(107),
    { approved: 0, performed: 0, reserved: 0 },
    "descarte não concede nem reserva horas",
  );
  await deny(async () =>
    approve(await participant(discarded, 107), { start: time(15, 6), end: time(15, 18) }),
  );
  // As quatro guardas reais de descanso/frequência continuam funcionando.
  let restStart = time(20, 6);
  for (let n = 0; n < 5; n++) {
    const t = await turn(other, {
      start: restStart,
      end: addHours(restStart, 12),
      students: [id(110)],
    });
    if (n < 4) await decide(t);
    else await deny(() => decide(t));
    restStart = addHours(restStart, 36);
  }
  await db.exec("reset role");
  await db.query("update students set birth_date=$1 where id=$2", [
    `2000-${day(11).slice(5)}`,
    id(111),
  ]);
  await actor(1);
  await deny(() => turn(other, { start: time(10), end: time(11, 6), students: [id(111)] }));
  await db.exec("reset role");
  await db.query(
    "insert into internship_instruction_blocks(program_id,starts_at,ends_at,title,source_reference) values($1,$2,$3,'QTS fictício','Fonte fictícia')",
    [id(10), time(13, 6), time(13, 18)],
  );
  await actor(1);
  await deny(() => turn(other, { start: time(13, 6), end: time(13, 18), students: [id(112)] }));
  await db.exec("reset role");
  await db.query("insert into duty_rosters values($1,$2,'publicada',$3,$4)", [
    id(40),
    id(8),
    day(30),
    day(31),
  ]);
  await db.query("insert into duty_permanence_services values($1,$2,$3,'ABM fictícia','3A')", [
    id(40),
    time(30, 6),
    time(31, 6),
  ]);
  await db.query("insert into duty_assignments values($1,$2,$3,null,$4,$5,'prevista')", [
    id(41),
    id(112),
    id(40),
    id(8),
    day(30),
  ]);
  await actor(1);
  await deny(() => turn(other, { start: time(31, 18), end: time(32, 6), students: [id(112)] }));
  await db.query(
    "insert into internship_student_blackouts(program_id,student_id,starts_on,ends_on,blocked_weekdays,reason) values($1,$2,$3,$3,array[0,1,2,3,4,5,6],'Bloqueio fictício')",
    [id(10), id(113), day(40)],
  );
  await deny(() => turn(other, { start: time(40, 6), end: time(40, 18), students: [id(113)] }));
  await db.exec("reset role");
  await db.query("insert into duty_impediments values($1,$2,true,$3,$3,null)", [
    id(42),
    id(114),
    day(45),
  ]);
  await db.query("update students set course_status='desligado' where id=$1", [id(115)]);
  await actor(1);
  await deny(() => turn(other, { start: time(45, 6), end: time(45, 18), students: [id(114)] }));
  await deny(() =>
    turn(other, { start: time(45, 6), end: time(45, 18), students: [id(116), id(115)] }),
  );
  // Conciliação manual de fonte PDF, sem tocar na fonte ou duplicar serviço.
  await db.exec("reset role");
  await db.query("insert into schedule_documents values($1,$2,'published')", [id(50), id(8)]);
  await db.query(
    "insert into schedule_assignments(id,document_id,student_id,duty_date,duty_function,status) values($1,$2,$3,$4,'Apoio ao CFSD 2026.3','published')",
    [id(51), id(50), id(117), day(50)],
  );
  await actor(1);
  await deny(() => turn(other, { start: time(50), end: time(51, 6), students: [id(117)] }));
  await deny(() =>
    turn(other, {
      start: time(50),
      end: time(51, 6),
      students: [id(118)],
      sources: [{ studentId: id(118), assignmentId: id(51), confirmed: true }],
    }),
  );
  await deny(() =>
    turn(other, {
      start: time(51),
      end: time(52, 6),
      students: [id(117)],
      sources: [{ studentId: id(117), assignmentId: id(51), confirmed: true }],
    }),
  );
  await deny(() =>
    turn(other, {
      start: time(50),
      end: time(51, 6),
      students: [id(117)],
      sources: [{ studentId: id(117), assignmentId: id(51) }],
    }),
  );
  const linked = await turn(other, {
    start: time(50),
    end: time(51, 6),
    students: [id(117)],
    sources: [{ studentId: id(117), assignmentId: id(51), confirmed: true }],
  });
  await decide(linked);
  check(
    await workload(117),
    { approved: 0, performed: 0, reserved: 720 },
    "vínculo PDF representa uma única reserva",
  );
  await db.exec("reset role");
  await db.query(
    "update schedule_assignments set duty_function='Apoio ao Dia ao 1º Ano' where id=$1",
    [id(51)],
  );
  await actor(1);
  await deny(async () =>
    approve(await participant(linked, 117), { start: time(50), end: time(51, 6) }),
  );
  await db.exec("reset role");
  await db.query(
    "insert into schedule_assignments(id,document_id,student_id,duty_function,status) values($1,$2,$3,'Apoio ao CFSD','published')",
    [id(52), id(50), id(119)],
  );
  await actor(1);
  await deny(() => turn(other, { start: time(55), end: time(56, 6), students: [id(119)] }));
  const ctx = await scalar("select internship_cfsd_context($1)", [id(10)]);
  check(
    ctx.activities.some((row) => row.id === main),
    true,
    "consulta inclui atividade",
  );
  check(
    ctx.turns.find((row) => row.id === first).participants.length,
    2,
    "consulta individualiza os cadetes",
  );
  await db.exec("reset role");
  check(await oldSnapshot(), beforeOld, "serviço GBM e participação anteriores ficaram idênticos");
  check(
    (await scalar(
      "select count(*)::int from audit_logs where entity='internship_execution_records'",
    )) > 0,
    true,
    "homologações e correções são auditadas",
  );
  check(
    (await scalar(
      "select count(*)::int from audit_logs where entity='internship_cfsd_activities'",
    )) > 0,
    true,
    "atividade auditada",
  );
  check(
    (await scalar("select count(*)::int from audit_logs where entity='internship_cfsd_turns'")) > 0,
    true,
    "turno auditado",
  );
  await db.exec("reset role");
  await db.exec(await sql("20261120202628_internship_cfsd_t4_batismo_credit.sql"));
  await testCfsdAbm({ db, id, actor, scalar, check, deny });
  await testCfsdT5History({ db, id, actor, scalar, check, deny });
  await testT4({db,id,actor,scalar,check,deny});
  await db.exec('reset role');
  const batchSource=await readFile(new URL('./register-homologate-cfsd-t4-2026-11-14.sql',import.meta.url),'utf8');
  const block=batchSource.slice(batchSource.indexOf('do $batch$'),batchSource.indexOf('$batch$;')+8).replace('begin\n if not public.internship_cfsd_can_manage()', 'begin\n return;\n if not public.internship_cfsd_can_manage()');
  await db.exec(block);check(true,true,'lote integral compila no PostgreSQL sem execução de dados');
  console.log(
    JSON.stringify({
      checks,
      result: "passed",
      database: "PostgreSQL descartável em memória",
      productionWrites: 0,
    }),
  );
} catch (error) {
  console.error(
    JSON.stringify({ checks, message: error.message, code: error.code, where: error.where }),
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
