-- Current global-role check; disposable fixture only.
CREATE OR REPLACE FUNCTION public.internship_is_coordinator()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role = 'coordenacao'
  );
$function$

;
