import { readFile } from "node:fs/promises";

/** Apenas dados fictícios no mesmo banco descartável da regressão CFSD. */
export async function testCfsdT5History({ db, id, actor, scalar, check, deny }) {
  await db.exec("reset role");
  const guards = () =>
    db.query(
      "select proname,md5(prosrc) hash from pg_proc where proname in ('internship_check_assignment','internship_guard_shift','internship_guard_execution','internship_assert_rest_frequency','internship_homologate_execution') order by proname",
    );
  const beforeGuards = (await guards()).rows;
  const dataHash = () =>
    scalar(
      "select md5(jsonb_build_array((select jsonb_agg(to_jsonb(a) order by id) from internship_assignments a),(select jsonb_agg(to_jsonb(s) order by id) from internship_shifts s),(select jsonb_agg(to_jsonb(r) order by id) from internship_execution_records r))::text)",
    );
  const beforeData = await dataHash();
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20261115011231_internship_cfsd_t5_historical_attestation.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  check(await dataHash(), beforeData, "DDL histórico não modifica participações, turnos ou horas");
  check(
    await scalar("select count(*)::int from internship_cfsd_t5_historical_attestations"),
    0,
    "migração não lança exceções reais",
  );
  const afterGuards = (await guards()).rows;
  check(
    afterGuards.filter((x) => x.proname !== "internship_check_assignment"),
    beforeGuards.filter((x) => x.proname !== "internship_check_assignment"),
    "demais guardas permanecem idênticas",
  );
  check(
    afterGuards.find((x) => x.proname === "internship_check_assignment").hash !==
      beforeGuards.find((x) => x.proname === "internship_check_assignment").hash,
    true,
    "somente a guarda central recebe a consulta delimitada ao atesto",
  );
  check(
    await scalar(
      "select relrowsecurity from pg_class where oid='internship_cfsd_t5_historical_attestations'::regclass",
    ),
    true,
    "atesto histórico protegido por RLS",
  );
  check(
    await scalar(
      "select count(*)::int from pg_proc where proname like 'internship_cfsd_t5_%' and has_function_privilege('anon',oid,'execute')",
    ),
    0,
    "funções históricas sem execução anônima",
  );
  const program = id(6000),
    student = id(219),
    other = id(218);
  const start = "2026-10-27T18:00:00-03:00",
    end = "2026-10-28T06:00:00-03:00";
  await actor(1);
  await db.query(
    "insert into internship_activity_types(id,program_id,code,name,training_axis,default_minutes) values($1,$2,'usb','USB fictícia','aph',720)",
    [id(7100), program],
  );
  await db.query(
    "insert into internship_sites(id,program_id,site_type,code,name,gbm_number) values($1,$2,'gbm','gbm_historico','GBM fictício histórico',1)",
    [id(7101), program],
  );
  await db.query(
    "insert into internship_resources(id,site_id,code,display_name,resource_type,capacity_per_shift) values($1,$2,'usb_historica','USB fictícia histórica','usb',2)",
    [id(7102), id(7101)],
  );
  await db.query(
    "insert into internship_shifts(id,program_id,activity_type_id,site_id,resource_id,starts_at,ends_at,capacity,status,published_by,published_at,created_by) values($1,$2,$3,$4,$5,'2026-10-26T18:00:00-03','2026-10-27T06:00:00-03',2,'publicado',$6,now(),$6)",
    [id(7103), program, id(7100), id(7101), id(7102), id(1)],
  );
  for (const [n, assignment] of [
    [219, 7104],
    [218, 7105],
  ]) {
    await db.query(
      "insert into internship_assignments(id,shift_id,student_id,created_by) values($1,$2,$3,$4)",
      [id(assignment), id(7103), id(n), id(1)],
    );
    await scalar(
      "select internship_homologate_execution($1,'integral','2026-10-26T18:00:00-03','2026-10-27T06:00:00-03',720,'Cap. Fictício','Atesto USB fictício',null,null,null)",
      [id(assignment)],
    );
  }
  const originalUsb = () =>
    scalar(
      "select jsonb_build_object('assignment',(select to_jsonb(a) from internship_assignments a where id=$1),'shift',(select to_jsonb(s) from internship_shifts s where id=$2),'records',(select jsonb_agg(to_jsonb(r) order by id) from internship_execution_records r where assignment_id=$1))",
      [id(7104), id(7103)],
    );
  const beforeUsb = await originalUsb();
  const activity = await scalar(
    "select internship_cfsd_t5_create_activity($1,$2,'Histórico fictício T5','Academia fictícia','2026-10-26','2026-10-31','Ordem e confirmação fictícias','Cap. Fictício')",
    [program, id(7110)],
  );
  const turn = (request = id(7111), ids = [student], dates = [start, end]) =>
    scalar(
      "select internship_cfsd_create_turn($1,$2,$3,$4,'Apoio histórico fictício atestado',$5,'[]')",
      [activity, request, ...dates, ids],
    );
  await deny(() => turn());
  await db.exec("reset role");
  const sourceHash = await scalar("select internship_cfsd_t5_history_source_hash($1)", [id(7104)]);
  await actor(1);
  const attest = (changes = {}) => {
    const x = {
      request: id(7112),
      person: student,
      prior: id(7104),
      hash: sourceHash,
      supervisor: "Cap. Fictício",
      paper: "Confirmação fictícia da Coordenação",
      reason:
        "Cumprimento confirmado; transcrição histórica, preservando USB e regra das novas escalas.",
      confirmed: true,
      ...changes,
    };
    return scalar("select internship_cfsd_t5_attest_history($1,$2,$3,$4,$5,$6,$7,$8,$9)", [
      activity,
      x.request,
      x.person,
      x.prior,
      x.hash,
      x.supervisor,
      x.paper,
      x.reason,
      x.confirmed,
    ]);
  };
  for (const n of [2, 4, 5, 6]) {
    await actor(n);
    await deny(() => attest());
  }
  await actor(1);
  await deny(() => attest({ confirmed: false }));
  await deny(() => attest({ hash: "0".repeat(32) }));
  await deny(() => attest({ person: other }));
  await deny(() => attest({ supervisor: "Oficial divergente" }));
  await deny(() => attest({ reason: "curta" }));
  const attestation = await attest();
  check(await attest(), attestation, "atesto idempotente sem duplicação");
  await deny(() => attest({ paper: "Referência diferente" }));
  await deny(() => attest({ request: id(7113) }));
  await deny(
    () =>
      db.query(
        "update internship_cfsd_t5_historical_attestations set reason='Alteração indevida de atesto histórico' where id=$1",
        [attestation],
      ),
    ["42501", "23514"],
  );
  await deny(
    () =>
      db.query("delete from internship_cfsd_t5_historical_attestations where id=$1", [attestation]),
    ["42501", "23514"],
  );
  // O mesmo turno continua bloqueado para outro cadete sem atesto específico.
  await deny(() => turn(id(7114), [other]));
  await db.exec("reset role");
  await db.query(
    "insert into duty_impediments(id,student_id,active,starts_on,ends_on) values($1,$2,true,'2026-10-27','2026-10-28')",
    [id(7115), student],
  );
  await actor(1);
  await deny(() => turn());
  await db.exec("reset role");
  await db.query("update duty_impediments set active=false where id=$1", [id(7115)]);
  await db.query(
    "insert into internship_instruction_blocks(id,program_id,title,source_reference,starts_at,ends_at,active,created_by) values($1,$2,'QTS fictício','QTS de teste','2026-10-27T19:00:00-03','2026-10-27T20:00:00-03',true,$3)",
    [id(7116), program, id(1)],
  );
  await actor(1);
  await deny(() => turn());
  await db.exec("reset role");
  await db.query("update internship_instruction_blocks set active=false where id=$1", [id(7116)]);
  await db.exec("reset role");
  await db.query("update students set birth_date='2000-10-27' where id=$1", [student]);
  await actor(1);
  await deny(() => turn());
  await db.exec("reset role");
  await db.query("update students set birth_date=null where id=$1", [student]);
  await actor(1);
  const originalRecord = await scalar(
    "select id from internship_execution_records where assignment_id=$1",
    [id(7104)],
  );
  await db.exec("begin");
  await scalar(
    "select internship_homologate_execution($1,'integral','2026-10-26T18:00:00-03','2026-10-27T06:00:00-03',720,'Cap. Fictício','Atesto USB revisado fictício',null,null,'Revisão fictícia da fonte')",
    [id(7104)],
  );
  await deny(() => turn());
  await db.exec("rollback");
  check(
    await scalar("select id from internship_execution_records where assignment_id=$1", [id(7104)]),
    originalRecord,
    "teste de fonte alterada revertido integralmente",
  );
  await db.exec("set timezone='America/Belem'");
  const shift = await turn();
  await scalar(
    "select internship_cfsd_set_turn_status($1,'rascunho','publicado','Transcrição histórica expressamente atestada')",
    [shift],
  );
  const assignment = await scalar("select id from internship_assignments where shift_id=$1", [
    shift,
  ]);
  await scalar(
    "select internship_cfsd_homologate($1,null,'integral',$2,$3,720,'Cap. Fictício','Confirmação fictícia da Coordenação','Histórico atestado, USB preservado')",
    [assignment, start, end],
  );
  await db.exec("set timezone='UTC'");
  check(
    await scalar(
      "select approved_minutes from internship_execution_records where assignment_id=$1",
      [assignment],
    ),
    720,
    "histórico recebe exatamente 12h de Liderança",
  );
  check(await originalUsb(), beforeUsb, "USB e sua homologação permanecem intactos");
  await deny(() => turn(id(7117), [student], ["2026-10-28T18:00:00-03", "2026-10-29T06:00:00-03"]));
  await deny(() =>
    db.query(
      "insert into internship_assignments(shift_id,student_id,created_by) values($1,$2,$3)",
      [shift, student, id(1)],
    ),
  );
  await db.exec("reset role");
  check(
    await scalar(
      "select count(*)::int from audit_logs where entity='internship_cfsd_t5_historical_attestations' and entity_id=$1",
      [attestation],
    ),
    1,
    "atesto tem autoria e auditoria únicas",
  );
  await actor(2);
  check(
    await scalar("select count(*)::int from internship_cfsd_t5_historical_attestations"),
    0,
    "aluno não lê atestos administrativos de terceiros",
  );
}
