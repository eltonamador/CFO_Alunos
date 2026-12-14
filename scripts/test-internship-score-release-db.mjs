import { readFile } from 'node:fs/promises';

/** Extensão da suíte descartável: nota do estágio ao aluno, publicação fechada por padrão. */
export async function testScoreRelease({db,scalar,check,deny,coord}) {
 const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
 const cadet=id(900), other=id(901), alunoCadet=id(2), alunoOther=id(5);
 const as=async user=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec('set role authenticated');};
 await db.exec('reset role');
 await db.exec(`alter table public.profiles add column if not exists student_id uuid;
  create or replace function public.current_student_id() returns uuid language sql stable security definer set search_path=public as $$select student_id from public.profiles where id=auth.uid()$$;
  insert into public.students values('${cadet}'),('${other}');
  update public.profiles set student_id='${cadet}' where id='${alunoCadet}';
  update public.profiles set student_id='${other}' where id='${alunoOther}';`);
 await as(coord);
 const listBefore=await scalar('select internship_scoring.list()');
 await db.exec('reset role');
 await db.exec(await readFile('supabase/migrations/20261214200000_internship_score_student_release.sql','utf8'));
 await as(coord);
 check(await scalar('select internship_scoring.list()'),listBefore,'list() delega a list_for sem mudar o resultado');

 const common=Object.fromEntries(['pontualidade','seguranca','tecnica','equipe','postura','aprendizagem'].map(k=>[k,'esperado']));
 let seq=0;
 const evaluate=async(student,activity,technicalRatings,{ratings=common,day=10}={})=>{
  seq++;const eid=id(910000+seq), aid=id(920000+seq);
  await db.exec('reset role');
  await db.query('insert into internship_assignments values($1)',[aid]);
  await db.query(`insert into internship_evaluations(id,assignment_id,student_id,version,context,source,status,ratings,details,created_at,created_by,submitted_at,evaluator_name) values($1,$2,$3,1,$4,'digital','liberada',$5,$6,now(),$7,$8,'Oficial de teste')`,
   [eid,aid,student,{activity_name:activity,starts_at:`2026-11-${String(day).padStart(2,'0')}T18:00:00-03:00`,student_number:student===cadet?'90':'91',war_name:student===cadet?'CADETE TESTE':'OUTRO'},ratings,{formVersion:2,technicalRatings},coord,`2026-11-${String(day+1).padStart(2,'0')}T12:00:00-03:00`]);
  await as(coord);
  return eid;
 };
 await evaluate(cadet,'USB — APH',{usb_abordagem:'acima',usb_cuidado:'acima'},{day:1});
 await evaluate(cadet,'USB — APH',{usb_abordagem:'esperado',usb_cuidado:'esperado'},{day:2});
 await evaluate(cadet,'AR — Salvamento',{ar_preparo:'acima',ar_apoio:'esperado'},{day:3});
 await evaluate(cadet,'Guarda-vida',{praia_prevencao:'esperado',praia_apoio:'esperado'},{day:4});
 const below=await evaluate(cadet,'USB — APH',{usb_abordagem:'nao_observado',usb_cuidado:'nao_observado'},{day:5});
 await evaluate(other,'USB — APH',{usb_abordagem:'esperado',usb_cuidado:'esperado'},{day:6});

 let p=await scalar('select public.internship_score_release_preview($1)',[cadet]);
 check(p.blockers,[],'prévia sem bloqueios');
 check(p.modalities.map(m=>[m.code,m.count,m.score]),[['usb',2,8.6],['ar',1,8.6],['guarda_vida',1,8]],'médias por modalidade');
 check(p.finalScore,8.4,'NFE = média das três modalidades (8,2)');
 check(p.band.label,'Desempenho esperado','faixa pedagógica');
 check(p.modalities[0].services.map(s=>[s.commonScore,s.technicalScore,s.score]),[[8,10,9.2],[8,8,8]],'NC, NT e nota de cada plantão');
 check(p.notComputed.map(n=>[n.evaluationId,n.reason]),[[below,'observacao_minima']],'plantão abaixo do mínimo fora da média');
 check(await scalar('select count(*)::int from internship_score_releases'),0,'prévia não grava');
 const otherPreview=await scalar('select public.internship_score_release_preview($1)',[other]);
 check(otherPreview.finalScore,null,'sem as três modalidades não há NFE');
 check(otherPreview.blockers.length,2,'bloqueia modalidades sem nota');

 await as(alunoCadet);
 check(await scalar('select public.internship_my_score()'),null,'aluno não vê nada antes da publicação');
 await as(coord);
 await deny('select public.internship_score_release_publish($1,$2)',[[cadet],'curto'],'fundamento obrigatório');
 await deny('select public.internship_score_release_publish($1,$2)',[[cadet,other],'Ata da reunião da Coordenação'],'publicação atômica com bloqueio');
 check(await scalar('select count(*)::int from internship_score_releases'),0,'nada publicado quando um cadete bloqueia');
 check(await scalar('select public.internship_score_release_publish($1,$2)',[[cadet],'Ata da reunião da Coordenação']),{published:1,unchanged:0},'publica');
 check(await scalar('select public.internship_score_release_publish($1,$2)',[[cadet,cadet],'Ata da reunião da Coordenação']),{published:0,unchanged:1},'republicação idêntica não duplica');

 await as(alunoCadet);
 let mine=await scalar('select public.internship_my_score()');
 check([mine.finalScore,mine.releaseVersion,'blockers' in mine,'studentId' in mine],[8.4,1,false,false],'aluno vê o próprio retrato, sem campos internos');
 check(await scalar('select count(*)::int from internship_score_releases'),0,'aluno não lê a tabela');
 await deny("insert into internship_score_releases(student_id,version,payload,reason,published_by) values($1,9,'{}','Tentativa de aluno',$2)",[cadet,alunoCadet]);
 await deny("update internship_score_releases set payload='{}'");await deny('delete from internship_score_releases');
 await deny('select public.internship_score_release_preview($1)',[cadet]);
 await deny('select public.internship_score_release_publish($1,$2)',[[cadet],'Tentativa do próprio aluno']);
 await as(alunoOther);
 check(await scalar('select public.internship_my_score()'),null,'outro aluno não vê nota alheia');
 for(const user of [id(3),id(4),id(6)]){
  await as(user);
  await deny('select public.internship_my_score()');
  await deny('select public.internship_score_release_preview($1)',[cadet]);
  await deny('select public.internship_score_release_publish($1,$2)',[[cadet],'Tentativa sem permissão']);
  await deny('select public.internship_score_release_withdraw($1,$2)',[[cadet],'Tentativa sem permissão']);
  check(await scalar('select count(*)::int from internship_score_releases'),0,`perfil ${user.slice(-1)} não lê retratos`);
 }
 await db.exec('reset role;set role anon');
 await deny('select public.internship_my_score()');await deny('select public.internship_score_release_preview($1)',[cadet]);
 await as(coord);

 await evaluate(cadet,'Guarda-vida',{praia_prevencao:'acima',praia_apoio:'acima'},{day:7});
 await as(alunoCadet);
 check((await scalar('select public.internship_my_score()')).finalScore,8.4,'retrato publicado não muda sozinho');
 await as(coord);
 check(await scalar('select public.internship_score_release_publish($1,$2)',[[cadet],'Ata da reunião da Coordenação']),{published:1,unchanged:0},'nova versão');
 check(await scalar("select string_agg(version||':'||coalesce(withdraw_reason,'vigente'),'|' order by version) from internship_score_releases where student_id=$1",[cadet]),'1:Substituída por nova versão publicada.|2:vigente','versão anterior preservada e substituída');
 await as(alunoCadet);
 mine=await scalar('select public.internship_my_score()');
 check([mine.finalScore,mine.releaseVersion],[8.6,2],'aluno vê a nova versão');

 await evaluate(cadet,'AR — Salvamento',{ar_preparo:'esperado',ar_apoio:'esperado'},{day:8,ratings:{...common,tecnica:''}});
 p=await scalar('select public.internship_score_release_preview($1)',[cadet]);
 check(p.notComputed.filter(n=>n.reason==='pendencia').length,1,'pendência diferente do mínimo identificada');
 await deny('select public.internship_score_release_publish($1,$2)',[[cadet],'Ata da reunião da Coordenação'],'pendência bloqueia publicação');
 await deny('select public.internship_score_release_withdraw($1,$2)',[[cadet],'curto'],'retirada exige motivo');
 check(await scalar('select public.internship_score_release_withdraw($1,$2)',[[cadet],'Retirada para conferência da Coordenação']),1,'retira');
 await as(alunoCadet);
 check(await scalar('select public.internship_my_score()'),null,'retirada some para o aluno');
 await db.exec('reset role');
}
