-- Operational coverage only: no scores, averages, concepts or review details leave this RPC.
-- The private implementation can inspect scoring while planners retain their existing access.
create function internship_scoring.planning_coverage(p_program_id uuid)
returns table(student_id uuid, activity_code text)
language plpgsql stable security definer set search_path='' as $$
declare averages jsonb;
begin
  if auth.uid() is null or not public.internship_can_manage() then
    raise exception 'Acesso restrito à administração do estágio.' using errcode='42501';
  end if;
  -- Reuse the canonical eligibility classifier, including revocations, stale sources,
  -- duplicate assignments and the existing, internally approved historical exceptions.
  select internship_scoring.modality_averages(coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'studentId',c.student_id,'assignmentId',c.assignment_id,
    'source',c.source_snapshot,'result',c.result,'superseded',false,
    'sourceChanged',c.source_hash is distinct from encode(extensions.digest(
      internship_scoring.snapshot(c.evaluation_id)::text,'sha256'),'hex'),
    'reviews',coalesce((select jsonb_agg(jsonb_build_object('decision',r.decision)) from (
      select decision from public.internship_score_reviews where conversion_id=c.id
      order by sequence desc limit 1) r),'[]'::jsonb)
  )),'[]'::jsonb)) into averages
  from public.internship_score_conversions c
  join public.internship_assignments a on a.id=c.assignment_id
  join public.internship_shifts sh on sh.id=a.shift_id
  where sh.program_id=p_program_id
    and not exists(select 1 from public.internship_score_conversions newer where newer.supersedes_id=c.id);

  return query
  select cadet.id,m.code from public.internship_planning_cadets(p_program_id) cadet
  cross join (values ('guarda_vida'::text),('ar'::text)) m(code)
  where not exists (
    select 1 from jsonb_array_elements(averages->'students') s
    where s->>'studentId'=cadet.id::text and (s->'modalities'->m.code->>'count')::integer>0
  ) order by cadet.id,m.code;
end $$;
create function public.internship_planning_coverage(p_program_id uuid)
returns table(student_id uuid, activity_code text)
language sql stable security invoker set search_path='' as $$
  select * from internship_scoring.planning_coverage(p_program_id)
$$;
revoke all on function internship_scoring.planning_coverage(uuid),public.internship_planning_coverage(uuid) from public,anon,authenticated;
grant execute on function internship_scoring.planning_coverage(uuid),public.internship_planning_coverage(uuid) to authenticated;
notify pgrst,'reload schema';
