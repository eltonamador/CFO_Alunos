/** Read model and audited justification, against disposable PostgreSQL and fictitious records only. */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const runtime = createRequire("/private/tmp/cfo-change-impact-runtime/package.json");
const { PGlite } = runtime("@electric-sql/pglite");
const db = new PGlite();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
let checks = 0;
const check = (actual, expected, message) => {
  assert.deepEqual(actual, expected, message);
  checks++;
};
const scalar = async (query, params = []) =>
  Object.values((await db.query(query, params)).rows[0])[0];
const deny = async (fn) => {
  await assert.rejects(fn, (e) => e.code === "42501");
  checks++;
};
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table profiles(id uuid primary key, role text, active boolean, delegated boolean);
    create function public.internship_can_manage() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.profiles where id=auth.uid() and active and (role='coordenacao' or (role='aluno' and delegated)))$$;
    create function public.internship_has_role(roles text[]) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.profiles where id=auth.uid() and active and role=any(roles))$$;
    create table internship_programs(id uuid primary key, timezone text, ends_on date);
    create table internship_shifts(id uuid primary key,program_id uuid,status text,starts_at timestamptz,ends_at timestamptz);
    create table internship_assignments(id uuid primary key default gen_random_uuid(),shift_id uuid,student_id uuid,status text,reason text);
    create table internship_change_requests(id uuid primary key,assignment_id uuid,other_assignment_id uuid,status text);
    create table internship_cancellation_requests(id uuid primary key,program_id uuid,status text);
    create table internship_cancellation_request_items(request_id uuid,assignment_id uuid);
    create table duty_impediments(student_id uuid,impediment_type text,starts_on date,ends_on date,reason text,operational_note text,registered_by uuid,active boolean default true);
    create table audit_logs(entity text,after_data jsonb);
    create function audit_change() returns trigger language plpgsql as $$begin insert into audit_logs values(tg_table_name,to_jsonb(new));return new;end$$;
    create trigger assignment_audit after insert or update on internship_assignments for each row execute function audit_change();
    create function internship_substitute_assignment(source uuid,target uuid,why text) returns uuid language plpgsql as $$declare result uuid;begin
      update internship_assignments set status='substituida',reason=why where id=source;
      insert into internship_assignments(shift_id,student_id,status,reason) select shift_id,target,'prevista',why from internship_assignments where id=source returning id into result; return result;end$$;
    create function internship_fill_cancelled_vacancy(source uuid,target uuid,why text) returns uuid language sql as $$select internship_substitute_assignment(source,target,why)$$;
    grant usage on schema public,auth to anon,authenticated;
    alter table internship_change_requests enable row level security;
    alter table internship_assignments enable row level security;
    alter table internship_cancellation_requests enable row level security;
    alter table internship_cancellation_request_items enable row level security;
  `);
  for (const [n, role, active, delegated] of [
    [1, "coordenacao", true, false],
    [2, "aluno", true, true],
    [3, "aluno", true, false],
    [4, "instrutor", true, false],
    [5, "coordenacao", false, false],
  ])
    await db.query("insert into profiles values($1,$2,$3,$4)", [id(n), role, active, delegated]);
  for (const n of [20, 21])
    await db.query("insert into internship_programs values($1,'America/Belem',current_date+100)", [
      id(n),
    ]);
  for (const n of [30, 31, 32]) {
    await db.query(
      "insert into internship_shifts values($1,$2,'publicado',now()+interval '2 days',now()+interval '2 days 12 hours')",
      [id(n), id(n === 32 ? 21 : 20)],
    );
    await db.query(
      "insert into internship_assignments(id,shift_id,student_id,status) values($1,$2,$3,'prevista')",
      [id(n + 10), id(n), id(n + 100)],
    );
  }
  await db.query(
    "insert into internship_change_requests values($1,$2,$3,'pendente'),($4,$5,null,'homologada')",
    [id(50), id(40), id(41), id(51), id(42)],
  );
  await db.query(
    "insert into internship_cancellation_requests values($1,$2,'pendente'),($3,$4,'pendente')",
    [id(60), id(20), id(61), id(21)],
  );
  await db.query("insert into internship_cancellation_request_items values($1,$2),($3,$4)", [
    id(60),
    id(41),
    id(61),
    id(42),
  ]);
  const snapshot = () =>
    scalar(`select md5(jsonb_build_array(
    (select jsonb_agg(t order by id) from internship_shifts t),
    (select jsonb_agg(t order by id) from internship_assignments t),
    (select jsonb_agg(t order by id) from internship_change_requests t),
    (select jsonb_agg(t) from duty_impediments t))::text)`);
  const before = await snapshot();
  await db.exec(
    await readFile(
      "supabase/migrations/20261020191845_internship_change_impact_context.sql",
      "utf8",
    ),
  );
  check(
    await snapshot(),
    before,
    "migration does not change requests, shifts, assignments or impediments",
  );
  const actor = async (n) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [n ? id(n) : ""]);
    await db.exec(n ? "set role authenticated" : "set role anon");
  };
  const expected = [
    { request_id: id(50), assignment_id: id(40) },
    { request_id: id(50), assignment_id: id(41) },
    { request_id: id(60), assignment_id: id(41) },
  ];
  for (const n of [1, 2]) {
    await actor(n);
    const rows = (
      await db.query(
        "select * from internship_planning_pending_changes($1) order by request_id,assignment_id",
        [id(20)],
      )
    ).rows;
    check(
      rows,
      expected,
      "both managers see both sides and cancellation, without details or other program",
    );
    check(
      Object.keys(rows[0]).sort(),
      ["assignment_id", "request_id"],
      "no notes, scores or requester data",
    );
  }
  for (const n of [0, 3, 4, 5]) {
    await actor(n);
    await deny(() => db.query("select * from internship_planning_pending_changes($1)", [id(20)]));
  }
  await db.exec("reset role");
  check(await snapshot(), before, "previews do not mutate any record");
  await actor(2);
  await deny(() =>
    db.query("select internship_replace_with_impediment($1,$2,'saude',$3,current_date+4)", [
      id(40),
      id(140),
      "Justificativa operacional fictícia.",
    ]),
  );
  await actor(1);
  const newId = await scalar(
    "select internship_replace_with_impediment($1,$2,'saude',$3,current_date+4)",
    [id(40), id(140), "Justificativa dos alertas: necessidade operacional fictícia."],
  );
  await db.exec("reset role");
  const reason = await scalar("select reason from internship_assignments where id=$1", [newId]);
  check(
    reason.includes("Justificativa dos alertas: necessidade operacional fictícia."),
    true,
    "health substitution retains operational justification",
  );
  check(
    await scalar(
      "select count(*)::int from audit_logs where after_data->>'id'=$1 and after_data->>'reason'=$2",
      [newId, reason],
    ),
    1,
    "justification reaches audited history",
  );
  check(
    await scalar(
      "select count(*)::int from duty_impediments where student_id=$1 and ends_on=current_date+4",
      [id(130)],
    ),
    1,
    "impediment belongs to outgoing cadet",
  );
  check(
    await scalar("select status from internship_change_requests where id=$1", [id(50)]),
    "pendente",
    "fixture call does not decide a pending request",
  );
  process.stdout.write(`${checks} verificações PostgreSQL descartável aprovadas.\n`);
} finally {
  await db.close();
}
