/** Casos do evento histórico T4. Somente em PostgreSQL descartável. */
export async function testT4({db,id,actor,scalar,check,deny}) {
 const program=id(6000),classId=id(6001),policy='cfsd_t4_batismo_2026_11_12h';
 const students=[5,6,7,16,21,25].map(n=>'33333333-3333-3333-3333-'+String(n).padStart(12,'3'));
 // UUIDs do escopo histórico autorizado, com dados acadêmicos inteiramente fictícios.
 for(let i=0;i<students.length;i++)students[i]='33333333-3333-3333-3333-3333333333'+String([5,6,7,16,21,25][i]).padStart(2,'0');
 await db.exec('reset role');
 for(let i=0;i<students.length;i++)await db.query("insert into students(id,class_id,student_number,war_name,full_name) values($1,$2,$3,$4,$4)",[students[i],classId,100+i,'FICTÍCIO T4 '+i]);
 const create=(request=id(9500),start='2026-11-14')=>scalar('select internship_cfsd_t4_create_activity($1,$2,$3,$4,$5,$6,$7,$8)',[program,request,'Batismo fictício T4','ABM fictícia',start,'2026-11-15','Fonte e atesto fictícios T4','Cap Fictício']);
 await actor(3);await deny(()=>create());await actor(1);await deny(()=>create(id(9501),'2026-11-13'));
 const activity=await create();check(await create(),activity,'idempotência da atividade T4');
 check(await scalar('select supported_class from internship_cfsd_activities where id=$1',[activity]),'CFSD 2026.2','turma T4 correta');
 check(await scalar('select policy from internship_cfsd_t5_authorizations where activity_id=$1',[activity]),policy,'política T4 separada');
 const start='2026-11-14T16:00:00-03:00',end='2026-11-15T04:00:00-03:00';
 const turn=(request,ids,finish=end)=>scalar('select internship_cfsd_create_turn($1,$2,$3,$4,$5,$6,$7)',[activity,request,start,finish,'Oficinas fictícias',ids,'[]']);
 await deny(()=>turn(id(9510),students.slice(2),'2026-11-15T05:00:00-03:00'));
 await deny(()=>turn(id(9511),[students[0]]));
 const shift=await turn(id(9512),students.slice(2));
 await scalar('select internship_cfsd_set_turn_status($1,$2,$3,$4)',[shift,'rascunho','publicado','Atesto fictício expresso']);
 const assignments=(await db.query('select id from internship_assignments where shift_id=$1',[shift])).rows;
 for(const a of assignments)await scalar('select internship_cfsd_homologate($1,$2,$3,$4,$5,$6,$7,$8,$9)',[a.id,null,'integral',start,end,720,'Cap Fictício','Atesto fictício T4','Cumprimento confirmado na simulação']);
 check(await scalar('select sum(r.approved_minutes)::int from internship_execution_records r join internship_assignments a on a.id=r.assignment_id where a.shift_id=$1',[shift]),2880,'quatro oficineiros recebem 48h');
 const dutyIds=['02f5c6f2-edb5-4ce5-b88b-11b98d4e17b1','0d9f6d61-0d4d-43fa-b952-742f2335685b'];
 await db.exec('reset role');
 const roster=id(9520);await db.query("insert into duty_rosters values($1,$2,'publicada','2026-11-14','2026-11-14')",[roster,classId]);
 await db.query("insert into duty_permanence_services values($1,'2026-11-14T06:00:00-03','2026-11-15T06:00:00-03','ABM','3A')",[roster]);
 for(let i=0;i<2;i++){const role=await scalar('select id from duty_roles where code=$1 limit 1',[i?'apoio_1':'aluno_dia']);await db.query("insert into duty_assignments values($1,$2,$3,$4,$5,'2026-11-14','confirmada')",[dutyIds[i],students[i],roster,role,classId]);}
 await actor(1);
 for(let i=0;i<2;i++){
  await db.exec('reset role');const snap=await scalar('select internship_cfsd_abm_snapshot($1)',[dutyIds[i]]);await actor(1);
  const args=[activity,id(9530+i),dutyIds[i],i?'Apoio ao Dia ao 1º Ano':'Cadete de Dia ao 1º Ano',JSON.stringify(snap),'Mesmo evento T4 fictício; preservar ABM',true];
  const link=await scalar('select internship_cfsd_abm_link($1,$2,$3,$4,$5,$6,$7)',args);
  check(await scalar('select internship_cfsd_abm_link($1,$2,$3,$4,$5,$6,$7)',args),link,'vínculo idempotente');
  await scalar('select internship_cfsd_abm_decide($1,$2,$3,$4)',[link,'rascunho','confirmado','Atesto fictício']);
  await scalar('select internship_cfsd_abm_homologate($1,$2,$3,$4,$5,$6,$7,$8,$9)',[link,null,'integral',start,end,720,'Cap Fictício','Atesto fictício T4','Crédito de 12h pelo evento T4']);
 }
 check(await scalar('select count(*)::int from internship_shifts where operation_plan_id=$1',[activity]),1,'nenhum plantão ABM duplicado');
 check(await scalar('select sum(r.approved_minutes)::int from internship_cfsd_abm_executions r join internship_cfsd_abm_links l on l.id=r.link_id where l.activity_id=$1',[activity]),1440,'apoios logísticos recebem 24h');
 await deny(()=>scalar('select internship_cfsd_homologate($1,$2,$3,$4,$5,$6,$7,$8,$9)',[assignments[0].id,null,'integral',start,end,720,'Cap Fictício','Atesto fictício','Duplicação vedada']));
 check(await scalar("select has_function_privilege('anon','internship_cfsd_t4_create_activity(uuid,uuid,text,text,date,date,text,text)','execute')"),false,'API T4 sem execução anônima');
}
