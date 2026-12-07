-- A conta de teste permanece fora do efetivo oficial, mas pode conferir a
-- programação acadêmica publicada da sua turma como um aluno.
-- O acesso excepcional limita-se ao QTS e à escala de serviço da Academia.
create or replace function public.schedule_can_read_document(p_document_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(exists (
    select 1 from public.schedule_documents d
    where d.id = p_document_id
      and (
        public.schedule_can_publish()
        or (
          d.publication_status = 'published'
          and d.processing_status <> 'superseded'
          and (
            public.schedule_active_role() in ('instrutor', 'secretaria')
            or (public.schedule_active_role() = 'aluno' and exists (
              select 1 from public.students s
              where s.id = public.current_student_id()
                and s.class_id = d.class_id
                and s.deleted_at is null
                and (
                  (s.course_status = 'matriculado' and not s.is_test)
                  or (s.course_status = 'outro' and s.is_test and exists (
                    select 1 from public.schedule_types t
                    where t.id = d.schedule_type_id
                      and t.code in ('qts', 'oficial_dia')
                  ))
                )
            ))
          )
        )
      )
  ), false);
$$;

notify pgrst, 'reload schema';
