/** Casos fictícios, chamados exclusivamente pelo PostgreSQL descartável do teste CFSD. */
export async function testCfsdAbm({ db, id, actor, scalar, check, deny }) {
  const program = id(6000),
    classId = id(6001);
  const policy = "cfsd_t5_semana_zero_2026_10_12h";
  await db.exec("reset role");
  await db.query("insert into classes values($1,$2,'CFO fictício — conciliação ABM')", [
    classId,
    id(7),
  ]);
  for (let n = 200; n < 220; n++)
    await db.query(
      "insert into students(id,class_id,student_number,war_name,full_name) values($1,$2,$3,$4,$4)",
      [id(n), classId, n - 199, "FICTÍCIO " + n],
    );
  await db.query("insert into auth.users values($1)", [id(70)]);
  await db.query("insert into profiles values($1,'aluno',true,$2)", [id(70), id(200)]);
  await db.query(
    "insert into internship_programs(id,class_id,course_phase,name,starts_on,ends_on,required_minutes,target_minutes,status,published_by,published_at) values($1,$2,'CFO I','Programa fictício ABM','2026-09-26','2026-12-13',15000,15120,'publicado',$3,now())",
    [program, classId, id(1)],
  );
  await actor(1);
  await db.query(
    "insert into internship_activity_types(program_id,code,name,training_axis,default_minutes,requires_operation_plan) values($1,'apoio_ao_cfsd','Apoio fictício ao CFSD','lideranca',720,true)",
    [program],
  );
  const createActivity = (request = id(6100), start = "2026-10-26", end = "2026-10-31") =>
    scalar("select internship_cfsd_t5_create_activity($1,$2,$3,$4,$5,$6,$7,$8)", [
      program,
      request,
      "Apoio fictício T5",
      "Academia fictícia",
      start,
      end,
      "Ordem fictícia de reconhecimento T5",
      "Cap. Fictício",
    ]);
  await deny(() => createActivity(id(6199), "2026-10-25"));
  const activity = await createActivity();
  check(await createActivity(), activity, "autorização T5 é idempotente");
  check(
    await scalar("select policy from internship_cfsd_t5_authorizations where activity_id=$1", [
      activity,
    ]),
    policy,
    "política fixa de 12h explícita",
  );
  const groups = [
    [200, 201, 202, 203],
    [204, 205, 206, 207],
    [208, 201, 209, 210],
    [211, 212, 204, 213],
    [214, 215, 216, 217],
  ];
  const instant = (day, hour) =>
    "2026-10-" + day + "T" + String(hour).padStart(2, "0") + ":00:00-03:00";
  await db.exec("reset role");
  await db.query(
    "insert into duty_roles values($1,'aluno_dia','Dia ao 1º Ano',1),($2,'apoio_1','Apoio 1',2)",
    [id(6200), id(6201)],
  );
  for (const [index, group] of groups.entries()) {
    const date = 26 + index,
      roster = id(6210 + index);
    await db.query("insert into duty_rosters values($1,$2,'publicada',$3,$4)", [
      roster,
      classId,
      "2026-10-" + date,
      "2026-10-" + (date + 1),
    ]);
    await db.query("insert into duty_permanence_services values($1,$2,$3,'ABM fictícia','3A')", [
      roster,
      instant(date, 6),
      instant(date + 1, 6),
    ]);
    for (let position = 0; position < 2; position++)
      await db.query("insert into duty_assignments values($1,$2,$3,$4,$5,$6,'confirmada')", [
        id(6300 + index * 2 + position),
        id(group[position]),
        roster,
        id(6200 + (index === 2 ? 1 - position : position)),
        classId,
        "2026-10-" + date,
      ]);
  }
  const sourceHash = () =>
    scalar(
      "select md5(string_agg(to_jsonb(d)::text,',' order by d.id)) from duty_assignments d where class_id=$1",
      [classId],
    );
  const beforeSource = await sourceHash();
  const beforeShifts = await scalar(
    "select count(*)::int from internship_shifts where program_id=$1",
    [program],
  );
  await actor(1);
  const context = () => scalar("select internship_cfsd_abm_context($1)", [program]);
  const sources = (await context()).sources;
  check(sources.length, 10, "fontes são os dez compromissos ABM existentes");
  await db.exec("set timezone='America/Belem'");
  check(
    (await context()).sources.map((row) => row.snapshot),
    sources.map((row) => row.snapshot),
    "a representação da fonte não muda com o fuso da sessão do banco",
  );
  await db.exec("set timezone='UTC'");
  const link = (
    source,
    request,
    reason = "Mesmo apoio CFSD T5, funções conferidas com preservação da escala.",
    changes = {},
  ) =>
    scalar("select internship_cfsd_abm_link($1,$2,$3,$4,$5,$6,$7)", [
      activity,
      request,
      source.id,
      source.id === id(6304) || (source.snapshot.roleCode === "aluno_dia" && source.id !== id(6305))
        ? "Cadete de Dia ao 1º Ano"
        : "Apoio ao Dia ao 1º Ano",
      changes.snapshot ?? source.snapshot,
      reason,
      changes.confirmed ?? true,
    ]);
  const firstSource = sources.find((row) => row.id === id(6300));
  await deny(() => link(firstSource, id(6400), "curta"));
  await deny(() => link(firstSource, id(6400), undefined, { confirmed: false }));
  await deny(() =>
    link(firstSource, id(6400), undefined, {
      snapshot: { ...firstSource.snapshot, studentId: id(219) },
    }),
  );
  const links = [];
  for (const [index, source] of sources.entries()) links.push(await link(source, id(6400 + index)));
  check(await link(sources[0], id(6400)), links[0], "reenvio do vínculo não duplica participação");
  await deny(() => link(sources[0], id(6500)));
  await deny(() => link(sources[1], id(6400)));
  check(
    await scalar("select sum(reserved_minutes)::int from internship_cfsd_abm_workload($1)", [
      program,
    ]),
    0,
    "rascunhos não reservam crédito",
  );
  check(
    await scalar("select count(*)::int from internship_shifts where program_id=$1", [program]),
    beforeShifts,
    "vincular ABM não cria plantões",
  );
  const decide = (linkId, status = "confirmado") =>
    scalar(
      "select internship_cfsd_abm_decide($1,'rascunho',$2,'Conferência fictícia de enquadramento')",
      [linkId, status],
    );
  for (const linkId of links) await decide(linkId);
  await deny(() => decide(links[0]));
  check(
    await scalar("select sum(reserved_minutes)::int from internship_cfsd_abm_workload($1)", [
      program,
    ]),
    7200,
    "dez ABM reservam 120h curriculares, sem somar as 24h operacionais",
  );
  const nightAssignments = [];
  for (const [index, group] of groups.entries()) {
    const date = 26 + index;
    const shift = await scalar(
      "select internship_cfsd_create_turn($1,$2,$3,$4,'Apoio noturno fictício',$5,'[]')",
      [
        activity,
        id(6600 + index),
        instant(date, 18),
        instant(date + 1, 6),
        [id(group[2]), id(group[3])],
      ],
    );
    await scalar(
      "select internship_cfsd_set_turn_status($1,'rascunho','publicado','Conferência fictícia de rascunho')",
      [shift],
    );
    nightAssignments.push(
      ...(
        await db.query("select id,student_id from internship_assignments where shift_id=$1", [
          shift,
        ])
      ).rows.map((row) => ({ ...row, start: instant(date, 18), end: instant(date + 1, 6) })),
    );
  }
  await deny(() =>
    scalar("select internship_cfsd_create_turn($1,$2,$3,$4,'Duplicação fictícia',$5,'[]')", [
      activity,
      id(6699),
      instant(26, 6),
      instant(27, 6),
      [id(200)],
    ]),
  );
  check(
    await scalar("select sum(reserved_minutes)::int from internship_leadership_workload($1)", [
      program,
    ]),
    14400,
    "20 participações reservam exatamente 240h",
  );
  check(
    await scalar("select sum(planned_minutes)::int from internship_coordination_workload($1)", [
      program,
    ]),
    14400,
    "total curricular inclui os dois ramos uma vez",
  );
  const approveAbm = (
    linkId,
    expected = null,
    minutes = 720,
    attendance = "integral",
    override = {},
  ) => {
    const source = sources.find(
      (row) =>
        row.id ===
        (links.indexOf(linkId) >= 0 ? sources[links.indexOf(linkId)].id : firstSource.id),
    );
    return scalar(
      "select internship_cfsd_abm_homologate($1,$2,$3,$4,$5,$6,'Cap. Fictício','Atesto fictício T5','Crédito curricular fixo de 12h, separado do período operacional.')",
      [
        linkId,
        expected,
        attendance,
        override.start ??
          (attendance === "falta" || attendance === "dispensa" ? null : source.start),
        override.end ?? (attendance === "falta" || attendance === "dispensa" ? null : source.end),
        minutes,
      ],
    );
  };
  await deny(() => approveAbm(links[0], null, 1440));
  await deny(() => approveAbm(links[0], null, 719));
  await deny(() => approveAbm(links[0], null, 720, "falta"));
  await deny(() => approveAbm(links[0], null, 720, "integral", { start: instant(26, 0) }));
  for (const linkId of links) await approveAbm(linkId);
  await deny(() => approveAbm(links[0]));
  for (const row of nightAssignments)
    await scalar(
      "select internship_cfsd_homologate($1,null,'integral',$2,$3,720,'Cap. Fictício','Atesto fictício T5','Crédito de 12h conforme autorização T5')",
      [row.id, row.start, row.end],
    );
  const totals = async () =>
    scalar(
      "select jsonb_build_object('approved',sum(approved_minutes)::int,'reserved',sum(reserved_minutes)::int,'performed',sum(performed_minutes)::int) from internship_leadership_workload($1)",
      [program],
    );
  check(
    await totals(),
    { approved: 14400, reserved: 0, performed: 21600 },
    "240h homologadas e 360h operacionais medidas separadamente",
  );
  check(
    await scalar(
      "select sum(approved_minutes)::int from internship_official_workload where program_id=$1",
      [program],
    ),
    14400,
    "fonte oficial contém 240h, sem outro lançamento automático",
  );
  check(
    await scalar("select sum(validated_minutes)::int from internship_coordination_workload($1)", [
      program,
    ]),
    14400,
    "contador da Coordenação é coerente com a fonte oficial",
  );
  check(
    await scalar(
      "select count(*)::int from internship_assignments a join internship_shifts sh on sh.id=a.shift_id where sh.program_id=$1",
      [program],
    ),
    10,
    "somente dez participações de estágio direto; ABM continua na origem",
  );
  check(
    await scalar(
      "select count(*)::int from internship_coordination_schedule($1) where assignment_id is not null",
      [program],
    ),
    10,
    "agenda operacional não duplica os dez compromissos ABM",
  );
  for (const student of [201, 204])
    check(
      await scalar(
        "select approved_minutes::int from internship_leadership_workload($1) where student_id=$2",
        [program, id(student)],
      ),
      1440,
      "duas participações em dias diferentes somam 24h",
    );
  await actor(70);
  check(
    (await db.query("select * from internship_cfsd_abm_workload($1)", [program])).rows.length,
    1,
    "aluno recebe apenas sua própria carga ABM",
  );
  check(
    await scalar("select validated_minutes::int from internship_my_workload()"),
    720,
    "contador do aluno inclui 12h homologadas do vínculo",
  );
  check(
    await scalar("select count(*)::int from internship_cfsd_abm_links"),
    1,
    "RLS permite ao aluno somente seus próprios vínculos",
  );
  await deny(() =>
    scalar("select * from internship_coordination_workload_before_cfsd_abm($1)", [program]),
  );
  await deny(() => context());
  await deny(() => approveAbm(links[0]));
  await actor(2);
  await deny(() => link(firstSource, id(6799)));
  await deny(() => approveAbm(links[0]));
  for (const n of [4, 5, 6]) {
    await actor(n);
    await deny(() => context());
    await deny(() => scalar("select * from internship_cfsd_abm_workload($1)", [program]));
  }
  await actor(null, "anon");
  await deny(() => scalar("select * from internship_cfsd_abm_workload($1)", [program]));
  await actor(1);
  const current = await scalar(
    "select id from internship_cfsd_abm_executions where link_id=$1 and revision_of_id is null",
    [links[0]],
  );
  const revision = await approveAbm(links[0], current, 600, "parcial");
  check(
    (await totals()).approved,
    14280,
    "revisão substitui a carga anterior, sem somar as versões",
  );
  await deny(() => approveAbm(links[0], current));
  await approveAbm(links[0], revision, 720, "integral");
  check((await totals()).approved, 14400, "revisão pode restabelecer as 12h com histórico");
  await db.exec("reset role");
  check(
    await sourceHash(),
    beforeSource,
    "serviços ABM originais ficam byte a byte iguais após todo o fluxo fictício",
  );
  await db.query("update duty_assignments set status='cancelada' where id=$1", [firstSource.id]);
  await actor(1);
  const head = await scalar(
    "select id from internship_cfsd_abm_executions r where link_id=$1 and not exists(select 1 from internship_cfsd_abm_executions c where c.revision_of_id=r.id)",
    [links[0]],
  );
  await deny(() => approveAbm(links[0], head, 720));
  check((await totals()).approved, 14400, "mudança posterior da fonte não apaga horas homologadas");
  await approveAbm(links[0], head, 0, "dispensa");
  check(
    (await totals()).approved,
    13680,
    "retirada de crédito é decisão explícita por nova versão zero",
  );
  const extraActivity = await scalar(
    "select internship_cfsd_t5_create_activity($1,$2,'Verificação fictícia de 24h','Academia fictícia','2026-10-26','2026-10-31','Ordem fictícia 24h','Cap. Fictício')",
    [program, id(6901)],
  );
  await deny(() =>
    scalar("select internship_cfsd_create_turn($1,$2,$3,$4,'Fora da autorização T5',$5,'[]')", [
      extraActivity,
      id(6902),
      instant(31, 6),
      instant(31, 18),
      [id(218)],
    ]),
  );
  const extended = await scalar(
    "select internship_cfsd_create_turn($1,$2,$3,$4,'Serviço fictício de 24h',$5,'[]')",
    [extraActivity, id(6900), instant(30, 6), instant(31, 6), [id(218)]],
  );
  await scalar(
    "select internship_cfsd_set_turn_status($1,'rascunho','publicado','Confirmação fictícia de 24h')",
    [extended],
  );
  check(
    await scalar("select planned_minutes from internship_shifts where id=$1", [extended]),
    1440,
    "duração física de um turno direto não é encurtada",
  );
  check(
    await scalar(
      "select planned_minutes from internship_coordination_schedule($1) where shift_id=$2",
      [program, extended],
    ),
    720,
    "agenda distingue a carga curricular de 12h da duração",
  );
  const direct = await scalar("select id from internship_assignments where shift_id=$1", [
    extended,
  ]);
  await deny(() =>
    scalar(
      "select internship_cfsd_homologate($1,null,'integral',$2,$3,1440,'Cap. Fictício','Atesto fictício','Política fictícia 12h')",
      [direct, instant(30, 6), instant(31, 6)],
    ),
  );
  await db.exec("reset role");
  await db.query("insert into auth.users values($1)", [id(71)]);
  await db.query("insert into profiles values($1,'aluno',true,$2)", [id(71), id(218)]);
  await actor(71);
  check(
    await scalar("select planned_minutes from internship_my_shifts() where shift_id=$1", [
      extended,
    ]),
    720,
    "consulta protegida do próprio aluno distingue carga de 12h e intervalo de 24h",
  );
  check(
    await scalar("select planned_minutes::int from internship_my_workload()"),
    720,
    "contador do próprio aluno usa as 12h curriculares da autorização",
  );
  await actor(1);
  await db.exec("reset role");
  await db.query("insert into duty_rosters values($1,$2,'publicada','2026-10-29','2026-10-30')", [
    id(6920),
    classId,
  ]);
  await db.query("insert into duty_permanence_services values($1,$2,$3,'ABM fictícia','3A')", [
    id(6920),
    instant(29, 6),
    instant(30, 6),
  ]);
  await db.query("insert into duty_assignments values($1,$2,$3,$4,$5,'2026-10-29','confirmada')", [
    id(6921),
    id(219),
    id(6920),
    id(6200),
    classId,
  ]);
  await actor(1);
  const newSource = (await context()).sources.find((row) => row.id === id(6921));
  const stale = await link(newSource, id(6922));
  await db.exec("reset role");
  await db.query("update duty_assignments set role_id=$1 where id=$2", [id(6201), newSource.id]);
  await actor(1);
  await deny(() => decide(stale));
  check(
    await scalar(
      "select reserved_minutes::int from internship_cfsd_abm_workload($1) where student_id=$2",
      [program, id(219)],
    ),
    0,
    "fonte alterada não produz reserva",
  );
  await decide(stale, "cancelado");
  const refreshed = (await context()).sources.find((row) => row.id === id(6921));
  check(
    typeof (await link(refreshed, id(6923))),
    "string",
    "rascunho descartado não impede uma nova conciliação com fonte atualizada",
  );
  await db.exec("reset role");
  check(
    await scalar(
      "select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'internship_cfsd_abm_%' and has_function_privilege('anon',p.oid,'EXECUTE')",
    ),
    0,
    "nenhuma nova operação ABM é executável por anon",
  );
  check(
    await scalar(
      "select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('internship_cfsd_abm_links','internship_cfsd_abm_executions','internship_cfsd_t5_authorizations') and c.relrowsecurity",
    ),
    3,
    "RLS habilitada nas três estruturas",
  );
}
