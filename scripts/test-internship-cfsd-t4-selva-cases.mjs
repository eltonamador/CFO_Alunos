/** Exercita a política em banco descartável; os dados são inteiramente fictícios. */
export async function testSelva({db,id,actor,scalar,check,deny}) {
  const program=id(6000), klass=id(6001);
  const person=n=>'33333333-3333-3333-3333-3333333333'+String(n).padStart(2,'0');
  const nums=[1,2,7,9,11,13,14,15,17,18,22,24];
  await db.exec('reset role');
  for(const n of nums) await db.query("insert into students(id,class_id,student_number,war_name,full_name) values($1,$2,$3,$4,$4) on conflict(id) do nothing",[person(n),klass,200+n,'Fictício '+n]);
  await actor(1);
  // Usa modalidade e local GBM fictícios criados pela regressão histórica.
  await db.query("insert into internship_resources(id,site_id,code,display_name,resource_type,capacity_per_shift) values($1,$2,'usb_selva_ficticia','USB fictícia','usb',6)",[id(9710),id(7101)]);
  await db.query("insert into internship_shifts(id,program_id,activity_type_id,site_id,resource_id,starts_at,ends_at,capacity,status,published_by,published_at,created_by) values($1,$2,$3,$4,$5,'2026-11-28 19:45-03','2026-11-29 07:45-03',6,'publicado',$6,now(),$6)",[id(9700),program,id(7100),id(7101),id(9710),id(1)]);
  const sources=[
    [2,'ff534085-4bd8-475b-ace5-b8c0fbc3fe03'],[7,'66e4f6f1-ad78-4f42-9c08-760b46d5ed96'],
    [9,'87f56307-2960-4fa7-bc68-a6519bf330f0'],[13,'51b43c33-c2c4-4ed7-a8a7-cd9bb8d6838e'],
    [17,'5528df91-7eac-4012-a429-a5ba2d2e0c2a'],[18,'6a41036a-10d1-4070-a939-d350cf201a6e']
  ];
  for(const [n,assignment] of sources) await db.query("insert into internship_assignments(id,shift_id,student_id,created_by) values($1,$2,$3,$4)",[assignment,id(9700),person(n),id(1)]);
  await db.exec('reset role');
  const roster=id(9701);
  await db.query("insert into duty_rosters values($1,$2,'publicada','2026-11-28','2026-11-28')",[roster,klass]);
  await db.query("insert into duty_permanence_services values($1,'2026-11-28 06:00-03','2026-11-29 06:00-03','Local fictício','3A')",[roster]);
  const role=await scalar("select id from duty_roles where code='apoio_1' limit 1");
  for(const [n,assignment] of [[11,'ddc52f16-d541-4d91-a724-962aa4077032'],[24,'17a92ad3-d167-4a72-8575-87acf1181af0']])
    await db.query("insert into duty_assignments values($1,$2,$3,$4,$5,'2026-11-28','confirmada')",[assignment,person(n),roster,role,klass]);
  const roster2=id(9702), campos='617ccc70-827b-4647-b46f-8ea313c7425b';
  await db.query("insert into duty_rosters values($1,$2,'publicada','2026-11-29','2026-11-29')",[roster2,klass]);
  await db.query("insert into duty_permanence_services values($1,'2026-11-29 06:00-03','2026-11-30 06:00-03','Local fictício','3A')",[roster2]);
  await db.query("insert into duty_assignments values($1,$2,$3,$4,$5,'2026-11-29','confirmada')",[campos,person(15),roster2,role,klass]);
  await actor(1);
  const create=(req=id(9703), start='2026-11-29')=>scalar('select internship_cfsd_t4_selva_create_activity($1,$2,$3,$4,$5,$6,$7,$8)',[program,req,'Selva T4 fictícia','Local fictício',start,'2026-11-30','Atesto e escala fictícios','Cap Fictício']);
  await deny(()=>create(id(9711),'2026-11-28'));
  const activity=await create();check(await create(),activity,'idempotência da atividade de selva');
  await deny(()=>create(id(9712)));
  const start='2026-11-29 18:00-03',end='2026-11-30 06:00-03';
  const turn=(req,ids,finish=end)=>scalar("select internship_cfsd_create_turn($1,$2,$3,$4,$5,$6,'[]')",[activity,req,start,finish,'Apoio fictício atestado',ids]);
  await deny(()=>turn(id(9704),[person(15)]));
  await deny(()=>turn(id(9705),[person(1)],'2026-11-30 07:00-03'));
  const shift=await turn(id(9706),nums.filter(x=>x!==15).map(person));
  await scalar("select internship_cfsd_set_turn_status($1,'rascunho','publicado','Atesto fictício da Coordenação')",[shift]);
  check(await scalar('select count(*)::int from internship_assignments where shift_id=$1',[shift]),11,'onze participações diretas');
  await db.exec('reset role');
  check(await scalar("select internship_cfsd_t4_selva_prior_rest($1,$2,$3,'estagio')",[person(2),shift,sources[0][1]]),true,'par de estágio específico');
  check(await scalar("select internship_cfsd_t4_selva_prior_rest($1,$2,$3,'estagio')",[person(7),shift,sources[0][1]]),false,'outro cadete não usa par de estágio');
  check(await scalar("select internship_cfsd_t4_selva_prior_rest($1,$2,$3,'abm')",[person(11),shift,'ddc52f16-d541-4d91-a724-962aa4077032']),true,'par ABM específico');
  check(await scalar("select internship_cfsd_t4_selva_prior_rest($1,$2,$3,'abm')",[person(11),shift,'17a92ad3-d167-4a72-8575-87acf1181af0']),false,'outro par ABM bloqueado');
  const snap=await scalar('select internship_cfsd_abm_snapshot($1)',[campos]);
  await actor(1);
  const link=await scalar('select internship_cfsd_abm_link($1,$2,$3,$4,$5,$6,$7)',[activity,id(9707),campos,'Apoio ao Dia ao 1º Ano',JSON.stringify(snap),'Mesmo serviço ABM fictício e apoio à selva',true]);
  await scalar("select internship_cfsd_abm_decide($1,'rascunho','confirmado','Cumprimento fictício confirmado')",[link]);
  await scalar("select internship_cfsd_abm_homologate($1,null,'integral',$2,$3,720,'Cap Fictício','Atesto fictício selva','Doze horas fictícias confirmadas')",[link,start,end]);
  const assignments=(await db.query('select id from internship_assignments where shift_id=$1',[shift])).rows;
  for(const a of assignments) await scalar("select internship_cfsd_homologate($1,null,'integral',$2,$3,720,'Cap Fictício','Atesto fictício selva','Doze horas fictícias confirmadas')",[a.id,start,end]);
  check(await scalar('select sum(approved_minutes)::int from internship_execution_records r join internship_assignments a on a.id=r.assignment_id where a.shift_id=$1',[shift]),7920,'132h diretas');
  check(await scalar('select sum(approved_minutes)::int from internship_cfsd_abm_executions where link_id=$1',[link]),720,'12h vinculadas ao ABM');
  await deny(()=>scalar("select internship_cfsd_homologate($1,null,'integral',$2,$3,720,'Cap Fictício','Atesto fictício selva','Repetição indevida')",[assignments[0].id,start,end]));
  check(await scalar("select has_function_privilege('anon','internship_cfsd_t4_selva_create_activity(uuid,uuid,text,text,date,date,text,text)','execute')"),false,'API não acessível a anônimo');
}
