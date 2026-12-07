-- Lote autorizado expressamente pela Coordenação no chat em 15/11/2026.
-- Usa a RPC existente, preserva as versões anteriores e admite repetição sem novo crédito.
BEGIN;
DO $partial_batch$
DECLARE
  v_payload jsonb := $payload${"requestId":"e7f5eb41-5554-4224-91d5-7d189c892372","reference":"Atesto da Coordenação no Codex em 15/11/2026 · parciais 18/10 · 48h48 · lote e7f5eb41-5554-4224-91d5-7d189c892372","programId":"345ddc36-01c1-4c86-8410-9bcd2d38ba6f","actorId":"3c374559-2460-4afc-bfb9-95191fd5c1d5","authorization":"Pode homologar as 48h48 dos 11 cadetes de 18/10, incluindo os 30 minutos de mobilização nas praias e considerando Rivaldo e Sales, preservando escalas e pontos, sem duplicar créditos.","rows":[{"assignment_id":"07ee95b3-ce7d-4f44-aa5d-08b71648da53","name":"RIVALDO","expected_record_id":"35043a10-176e-439c-a601-903da4e28320","approved_minutes":387,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T14:12:00-03:00","supervisor_name":"2° ten soraia","activity":"ar","occurrence_reason":"Saída antecipada para instrução na ABM, por orientação da Coordenação.","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Participação expressamente confirmada pela Coordenação, consideradas as divergências de localização e horário, preservadas nos pontos e relatos. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"6b5778dc-2ef2-4f91-bf72-5fd05458f9bd","name":"GEOVAN","expected_record_id":"25acaf10-f965-47dd-9b49-958c61639579","approved_minutes":145,"actual_starts_at":"2026-10-18T09:30:00-03:00","actual_ends_at":"2026-10-18T11:55:00-03:00","supervisor_name":"Ten CLODOALDO","activity":"guarda_vida","occurrence_reason":"Falecimento de aluno CFSD","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Incluídos 30min de mobilização antes das 10h; sem desmobilização adicional. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"cdd968da-b0ce-471d-ac2c-c47608b486be","name":"GLEITON","expected_record_id":"13d880c5-b79d-4346-a72d-b555c026b10c","approved_minutes":143,"actual_starts_at":"2026-10-18T09:30:00-03:00","actual_ends_at":"2026-10-18T11:53:00-03:00","supervisor_name":"Ten Clodoaldo","activity":"guarda_vida","occurrence_reason":"Luto aluno soldado Jann","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Incluídos 30min de mobilização antes das 10h; sem desmobilização adicional. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"fd9afbbb-f085-48db-a5ae-f16cafb21a02","name":"ARIADNE","expected_record_id":"46e04bab-a0cb-448b-8b17-65659411bdb3","approved_minutes":150,"actual_starts_at":"2026-10-18T09:30:00-03:00","actual_ends_at":"2026-10-18T12:00:00-03:00","supervisor_name":"Tenente Clodoaldo","activity":"guarda_vida","occurrence_reason":"Estágio supervisionado cancelado devido ao falecimento do aluno soldado.","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Incluídos 30min de mobilização antes das 10h; sem desmobilização adicional. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"8d4f0ecd-c60d-43c6-88dd-89488011b7eb","name":"SALES","expected_record_id":"0635230b-7729-40d3-ad5b-f3acef4e3ad2","approved_minutes":404,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T14:29:00-03:00","supervisor_name":"2º Ten Soraia","activity":"usb","occurrence_reason":"Em luto ao falecimento do al sd, por orientação da coordenação.","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Participação expressamente confirmada pela Coordenação, consideradas as divergências de localização e horário, preservadas nos pontos e relatos. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"64a845bc-2030-4303-8057-69931a1124cb","name":"SERRA DIAS","expected_record_id":"69858287-58e4-4cc1-b1ad-08910660b318","approved_minutes":347,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T13:32:00-03:00","supervisor_name":"Ten Hualster","activity":"usb","occurrence_reason":"Liberação da coordenação por motivo de luto","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"183b15d3-47e2-41b5-a08c-49a9536f927c","name":"FREIRE","expected_record_id":"40b5dcaf-cc47-47e6-8c44-0606645b8896","approved_minutes":347,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T13:32:00-03:00","supervisor_name":"2º Ten Hualster","activity":"ar","occurrence_reason":"Por determinação do Maj Márcio Costa, em respeito ao falecimento do al sd Jann","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"537bedfb-3ad6-413c-bde6-ab8264220780","name":"T. SANTOS","expected_record_id":"bb7be044-c19a-4644-ae00-4c58881c80f7","approved_minutes":257,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T12:02:00-03:00","supervisor_name":"Cap Araújo","activity":"usb","occurrence_reason":"Falecimento de aluno soldado","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"83a77300-f36d-46a0-bc00-e7aea74aad56","name":"M. NASCIMENTO","expected_record_id":"e8bcedee-8696-4d3c-a933-eab5b294a120","approved_minutes":260,"actual_starts_at":"2026-10-18T07:45:00-03:00","actual_ends_at":"2026-10-18T12:05:00-03:00","supervisor_name":"Capitão Araújo","activity":"ar","occurrence_reason":"Estágio suspenso pelo falecimento do AL CFSD.","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"f13d8b02-9e99-48ca-aa09-5878df4230ed","name":"ARTUR","expected_record_id":"95ced293-5ca6-474f-bbb7-0aa8187653f0","approved_minutes":175,"actual_starts_at":"2026-10-18T09:30:00-03:00","actual_ends_at":"2026-10-18T12:25:00-03:00","supervisor_name":"Ten Clodoaldo","activity":"guarda_vida","occurrence_reason":"Liberação da coordenação em decorrência do falecimento do aluno  Jann André Assis Freitas","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Incluídos 30min de mobilização antes das 10h; sem desmobilização adicional. Escala, pontos e ficha anterior preservados; crédito único."},{"assignment_id":"68ff3840-8958-4048-87c2-a63dbb5f5208","name":"HAMILTON","expected_record_id":"ed68b1ff-71d4-4d8e-9b0e-ccf7bea366d8","approved_minutes":313,"actual_starts_at":"2026-10-18T09:30:00-03:00","actual_ends_at":"2026-10-18T14:43:00-03:00","supervisor_name":"Ten Clodoaldo","activity":"guarda_vida","occurrence_reason":"Ordem superior.","decision_reason":"Retificação da dispensa de 18/10 por autorização expressa da Coordenação neste chat em 15/11/2026: reconhecer cumprimento parcial até a saída registrada, em minutos completos. Ordem de suspensão via WhatsApp considerada. Incluídos 30min de mobilização antes das 10h; sem desmobilização adicional. Escala, pontos e ficha anterior preservados; crédito único."}]}$payload$::jsonb;
  v_item jsonb;
  v_current public.internship_execution_records;
  v_new public.internship_execution_records;
  v_context record;
  v_actor uuid;
  v_record uuid;
  v_exit timestamptz;
  v_entries integer;
  v_exits integer;
  v_locked integer;
  v_applied integer := 0;
  v_skipped integer := 0;
  v_count integer;
  v_distinct integer;
  v_minutes integer;
BEGIN
  SELECT id INTO STRICT v_actor FROM public.profiles
    WHERE id=(v_payload->>'actorId')::uuid AND active AND role='coordenacao';
  IF jsonb_array_length(v_payload->'rows')<>11
    OR (SELECT sum((x->>'approved_minutes')::integer) FROM jsonb_array_elements(v_payload->'rows') x)<>2928
    OR (SELECT count(DISTINCT x->>'assignment_id') FROM jsonb_array_elements(v_payload->'rows') x)<>11
    OR (SELECT count(*) FROM jsonb_array_elements(v_payload->'rows') x WHERE x->>'activity'='guarda_vida')<>5
    OR length(v_payload->>'reference')>200 THEN
    RAISE EXCEPTION 'Lote diferente da prévia autorizada.';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',v_actor::text,true);
  PERFORM set_config('role','authenticated',true);
  IF auth.uid() IS DISTINCT FROM v_actor
    OR NOT public.internship_has_role(array['coordenacao']) THEN
    RAISE EXCEPTION 'A Coordenação ativa deve executar a homologação.' USING ERRCODE='42501';
  END IF;
  PERFORM a.id FROM public.internship_assignments a
    JOIN jsonb_to_recordset(v_payload->'rows') AS x(assignment_id uuid) ON x.assignment_id=a.id
    ORDER BY a.id FOR UPDATE OF a;
  GET DIAGNOSTICS v_locked = ROW_COUNT;
  IF v_locked<>11 THEN RAISE EXCEPTION 'Participações incompletas.'; END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_payload->'rows') ORDER BY value->>'assignment_id'
  LOOP
    SELECT a.status assignment_status,sh.status shift_status,sh.program_id,sh.starts_at,sh.ends_at,
      sh.planned_minutes,t.code activity
      INTO STRICT v_context
      FROM public.internship_assignments a JOIN public.internship_shifts sh ON sh.id=a.shift_id
      JOIN public.internship_activity_types t ON t.id=sh.activity_type_id
      WHERE a.id=(v_item->>'assignment_id')::uuid;
    IF v_context.assignment_status<>'prevista' OR v_context.shift_status<>'publicado'
      OR v_context.program_id IS DISTINCT FROM (v_payload->>'programId')::uuid
      OR (v_context.starts_at AT TIME ZONE 'America/Belem')::date<>'2026-10-18'::date
      OR v_context.activity IS DISTINCT FROM v_item->>'activity' THEN
      RAISE EXCEPTION 'Contexto diferente para %.',v_item->>'name';
    END IF;

    SELECT r.* INTO STRICT v_current FROM public.internship_execution_records r
      WHERE r.assignment_id=(v_item->>'assignment_id')::uuid
      AND NOT EXISTS(SELECT 1 FROM public.internship_execution_records child WHERE child.revision_of_id=r.id);
    IF v_current.paper_reference=v_payload->>'reference'
      AND v_current.revision_of_id=(v_item->>'expected_record_id')::uuid
      AND v_current.validation_status='homologado' AND v_current.attendance_status='parcial'
      AND v_current.approved_minutes=(v_item->>'approved_minutes')::integer
      AND v_current.actual_starts_at=(v_item->>'actual_starts_at')::timestamptz
      AND v_current.actual_ends_at=(v_item->>'actual_ends_at')::timestamptz THEN
      v_skipped:=v_skipped+1;
      CONTINUE;
    END IF;
    IF v_current.id IS DISTINCT FROM (v_item->>'expected_record_id')::uuid
      OR v_current.validation_status<>'homologado' OR v_current.attendance_status<>'dispensa'
      OR v_current.approved_minutes<>0
      OR v_current.supervisor_name IS DISTINCT FROM v_item->>'supervisor_name' THEN
      RAISE EXCEPTION 'Ficha vigente alterada: %. Reconciliar antes de lançar.',v_item->>'name';
    END IF;

    SELECT count(*) FILTER(WHERE point_type='entrada'),count(*) FILTER(WHERE point_type='saida'),
      max(recorded_at) FILTER(WHERE point_type='saida')
      INTO v_entries,v_exits,v_exit FROM public.internship_attendance_points
      WHERE assignment_id=(v_item->>'assignment_id')::uuid;
    IF v_entries<>1 OR v_exits<>1
      OR date_trunc('minute',v_exit) IS DISTINCT FROM (v_item->>'actual_ends_at')::timestamptz
      OR (v_item->>'actual_starts_at')::timestamptz IS DISTINCT FROM
        (v_context.starts_at-(CASE WHEN v_context.activity='guarda_vida' THEN interval '30 minutes' ELSE interval '0 minutes' END))
      OR extract(epoch FROM ((v_item->>'actual_ends_at')::timestamptz-(v_item->>'actual_starts_at')::timestamptz))
        <>60*(v_item->>'approved_minutes')::integer
      OR v_exit>=v_context.ends_at
      OR (v_item->>'approved_minutes')::integer>v_context.planned_minutes THEN
      RAISE EXCEPTION 'Pontos/horários diferentes da prévia: %.',v_item->>'name';
    END IF;

    v_record:=public.internship_homologate_execution(
      (v_item->>'assignment_id')::uuid,'parcial',
      (v_item->>'actual_starts_at')::timestamptz,(v_item->>'actual_ends_at')::timestamptz,
      (v_item->>'approved_minutes')::integer,v_item->>'supervisor_name',v_payload->>'reference',
      v_item->>'occurrence_reason',true,v_item->>'decision_reason'
    );
    SELECT * INTO STRICT v_new FROM public.internship_execution_records WHERE id=v_record;
    IF v_new.revision_of_id IS DISTINCT FROM v_current.id OR v_new.attendance_status<>'parcial'
      OR v_new.validation_status<>'homologado'
      OR v_new.approved_minutes IS DISTINCT FROM (v_item->>'approved_minutes')::integer
      OR v_new.calculated_minutes IS DISTINCT FROM (v_item->>'approved_minutes')::integer
      OR v_new.actual_starts_at IS DISTINCT FROM (v_item->>'actual_starts_at')::timestamptz
      OR v_new.actual_ends_at IS DISTINCT FROM (v_item->>'actual_ends_at')::timestamptz
      OR v_new.entered_by IS DISTINCT FROM v_actor OR v_new.validated_by IS DISTINCT FROM v_actor THEN
      RAISE EXCEPTION 'Resultado inesperado: %.',v_item->>'name';
    END IF;
    v_applied:=v_applied+1;
  END LOOP;

  SELECT count(*),count(DISTINCT w.assignment_id),coalesce(sum(w.approved_minutes),0)
    INTO v_count,v_distinct,v_minutes FROM public.internship_official_workload w
    JOIN jsonb_to_recordset(v_payload->'rows') AS x(assignment_id uuid) ON x.assignment_id=w.assignment_id;
  IF v_applied+v_skipped<>11 OR v_count<>11 OR v_distinct<>11 OR v_minutes<>2928 THEN
    RAISE EXCEPTION 'Conciliação final inválida: %, %, %.',v_count,v_distinct,v_minutes;
  END IF;
  IF EXISTS(SELECT 1 FROM public.internship_official_workload
    WHERE program_id=(v_payload->>'programId')::uuid GROUP BY assignment_id HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Livro oficial com participação duplicada.';
  END IF;
END;
$partial_batch$;
COMMIT;
WITH actor AS MATERIALIZED (SELECT pr.id,p.id program_id,p.class_id FROM public.profiles pr CROSS JOIN public.internship_programs p WHERE pr.id='3c374559-2460-4afc-bfb9-95191fd5c1d5' AND pr.active AND pr.role='coordenacao' AND p.id='345ddc36-01c1-4c86-8410-9bcd2d38ba6f'), claims AS MATERIALIZED (SELECT set_config('request.jwt.claim.sub',id::text,true) claim,program_id,class_id FROM actor),session_context AS MATERIALIZED (SELECT set_config('role','authenticated',true) role_name,program_id,class_id FROM claims) 
SELECT now() checked_at,r.id,r.assignment_id,r.revision_of_id,r.approved_minutes,r.calculated_minutes,
 r.actual_starts_at,r.actual_ends_at,r.validation_status,r.attendance_status,r.paper_reference,r.decision_reason,
 r.entered_by,r.validated_by,r.validated_at
FROM session_context c JOIN public.internship_execution_records r ON true
WHERE c.role_name='authenticated' AND r.paper_reference='Atesto da Coordenação no Codex em 15/11/2026 · parciais 18/10 · 48h48 · lote e7f5eb41-5554-4224-91d5-7d189c892372'
ORDER BY r.assignment_id;
