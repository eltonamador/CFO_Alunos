import { readFileSync, writeFileSync } from 'node:fs';
import { rotationRestAvailability } from '../src/modules/internship-management/domain/rotation';
import { isBeachGbmTransition } from '../src/modules/internship-management/domain/transitionRest';
import { weeklyWindowOverlaps } from '../src/modules/internship-management/domain/blackouts';

// Read-only analysis of an explicitly captured context. No Supabase client or writes.
const context = JSON.parse(readFileSync('output/validacoes/praia-17-descanso-contexto.json','utf8'));
const live = JSON.parse(readFileSync('output/validacoes/praia-17-previa-original.json','utf8'));
const proposed = { startsAt:'2026-10-17T10:00:00-03:00', endsAt:'2026-10-17T18:00:00-03:00', activityCode:'guarda_vida' };
const results = context.cadets.map((cadet: any) => {
  const services = context.services.filter((s:any) => s.student_id===cadet.id && s.starts_at && s.ends_at).map((s:any)=>({...s,startsAt:s.starts_at,endsAt:s.ends_at,activityCode:s.activity}));
  const rest = rotationRestAvailability(services, proposed);
  const staticReasons:string[]=[];
  if(context.blackouts.some((b:any)=>b.student_id===cadet.id && weeklyWindowOverlaps(b,proposed.startsAt,proposed.endsAt))) staticReasons.push('Indisponibilidade cadastrada para o horário');
  if(cadet.birth_month_day==='10-17') staticReasons.push('Serviço no dia do aniversário');
  const reasons24 = [...rest.reasons,...staticReasons];
  // Reproduce the superseded 48h hard rule without changing today's 24h domain rule.
  const historicalShortTransition = services.some((s:any) => isBeachGbmTransition(s.activityCode, proposed.activityCode) && Math.max(Date.parse(proposed.startsAt)-Date.parse(s.endsAt),Date.parse(s.startsAt)-Date.parse(proposed.endsAt)) >= 24*3_600_000 && Math.max(Date.parse(proposed.startsAt)-Date.parse(s.endsAt),Date.parse(s.startsAt)-Date.parse(proposed.endsAt)) < 48*3_600_000);
  const reasons48 = [...reasons24, ...(historicalShortTransition ? ['Transição praia/GBM inferior às 48h da regra anterior'] : [])];
  const before = services.filter((s:any)=>Date.parse(s.endsAt)<=Date.parse(proposed.startsAt)).sort((a:any,b:any)=>Date.parse(b.endsAt)-Date.parse(a.endsAt))[0];
  const after = services.filter((s:any)=>Date.parse(s.startsAt)>=Date.parse(proposed.endsAt)).sort((a:any,b:any)=>Date.parse(a.startsAt)-Date.parse(b.startsAt))[0];
  const ui = live[0].options.find((o:any)=>o.id===cadet.id);
  if(!ui) throw new Error('Missing live candidate '+cadet.id);
  const uiEligible24 = !ui.text.includes('Serviço no mesmo horário') && !ui.text.includes('inferior a 24 horas') && !ui.text.includes('Indisponibilidade') && !ui.text.includes('Limite de três') && !ui.text.includes('Impedimento') && !ui.text.includes('aniversário');
  if(uiEligible24 !== (reasons24.length===0)) throw new Error('Domain/UI mismatch '+cadet.war_name);
  return {number:cadet.student_number,name:cadet.war_name,reasons48,reasons24,eligible48:reasons48.length===0,eligible24:reasons24.length===0,restBeforeHours:rest.restBeforeMinutes==null?null:rest.restBeforeMinutes/60,restAfterHours:rest.restAfterMinutes==null?null:rest.restAfterMinutes/60,before,after};
});
const report={captured_at:context.captured_at,window:proposed,slots:5,eligible48:results.filter((r:any)=>r.eligible48).length,eligible24:results.filter((r:any)=>r.eligible24).length,unfilledAt24:5-results.filter((r:any)=>r.eligible24).length,results,fingerprints:context.fingerprints,source:'Production published commitments and prior authenticated preview; no schedule or application rule changed.'};
writeFileSync('output/validacoes/praia-17-descanso-simulacao.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({eligible48:report.eligible48,eligible24:report.eligible24,unfilledAt24:report.unfilledAt24,candidates:results.filter((r:any)=>r.eligible24).map((r:any)=>({name:r.name,before:r.restBeforeHours,after:r.restAfterHours})),blocked:results.filter((r:any)=>!r.eligible24).map((r:any)=>({name:r.name,reasons:r.reasons24}))},null,2));
