-- Agenda operacional: entrega apenas nome e telefone confirmados, sem dados da auditoria.
-- A tabela continua restrita aos gestores. O cadete só consulta o programa em que participa.
create function public.internship_officer_choices(p_program_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not (
    public.internship_can_manage() or (
      public.internship_has_role(array['aluno']) and exists (
        select 1 from public.internship_assignments a
        join public.internship_shifts sh on sh.id = a.shift_id
        join public.internship_programs p on p.id = sh.program_id
        join public.students s on s.id = a.student_id
        where a.student_id = public.current_student_id() and s.deleted_at is null
          and a.status = 'prevista' and sh.status = 'publicado'
          and p.status = 'publicado' and p.id = p_program_id
      )
    )
  ) then
    raise exception 'Acesso reservado à administração e aos cadetes deste estágio.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('officer_name', c.officer_name, 'phone', c.phone)
      order by c.officer_name_key)
    from public.internship_verified_officer_contacts c where c.program_id = p_program_id
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.internship_officer_choices(uuid) from public, anon, authenticated;
grant execute on function public.internship_officer_choices(uuid) to authenticated;
notify pgrst, 'reload schema';
