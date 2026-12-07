-- Reutiliza as permissões, os gatilhos e a auditoria existentes em uma só transação.
-- SECURITY INVOKER mantém as leituras sujeitas às políticas RLS do administrador.
create function public.internship_review_and_homologate(
  p_id uuid, p_assignment_id uuid, p_decision text, p_note text,
  p_identity_confirmed boolean, p_whatsapp_sender_phone text,
  p_attendance_status text, p_actual_starts_at timestamptz, p_actual_ends_at timestamptz,
  p_approved_minutes integer, p_supervisor_name text,
  p_occurrence_reason text, p_occurrence_justified boolean, p_decision_reason text
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  e public.internship_evaluations;
  reference text;
begin
  if auth.uid() is null or not public.internship_can_manage() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_decision is distinct from 'liberada' then
    raise exception 'A homologação exige liberar a avaliação.' using errcode = '23514';
  end if;
  -- A mesma ordem de bloqueio da homologação serializa tentativas simultâneas.
  perform 1 from public.internship_assignments where id = p_assignment_id for update;
  select * into e from public.internship_evaluations where id = p_id;
  if e.id is null or e.assignment_id is distinct from p_assignment_id
    or e.status is distinct from 'respondida'
    or e.context is distinct from public.internship_evaluation_assignment(p_assignment_id)
    or exists (select 1 from public.internship_evaluations newer
      where newer.assignment_id = p_assignment_id and newer.version > e.version) then
    raise exception 'Avaliação indisponível para revisão.' using errcode = '23514';
  end if;
  if exists (select 1 from public.internship_execution_records r
    where r.assignment_id = p_assignment_id and r.validation_status = 'homologado'
      and not exists (select 1 from public.internship_execution_records child where child.revision_of_id = r.id)) then
    raise exception 'Horas já homologadas. Use a correção por nova versão.' using errcode = '23514';
  end if;
  reference := 'Avaliação ' || case when e.source = 'papel' then 'em papel ' else 'digital ' end
    || e.id::text || ' · versão ' || e.version::text;
  perform public.internship_review_evaluation_with_whatsapp(
    p_id, 'liberada', p_note, p_identity_confirmed, p_whatsapp_sender_phone
  );
  return public.internship_homologate_execution(
    p_assignment_id, p_attendance_status, p_actual_starts_at, p_actual_ends_at,
    p_approved_minutes, p_supervisor_name, reference,
    p_occurrence_reason, p_occurrence_justified, p_decision_reason
  );
end;
$$;
revoke all on function public.internship_review_and_homologate(
  uuid, uuid, text, text, boolean, text, text, timestamptz, timestamptz, integer, text, text, boolean, text
) from public, anon;
grant execute on function public.internship_review_and_homologate(
  uuid, uuid, text, text, boolean, text, text, timestamptz, timestamptz, integer, text, text, boolean, text
) to authenticated;
notify pgrst, 'reload schema';
