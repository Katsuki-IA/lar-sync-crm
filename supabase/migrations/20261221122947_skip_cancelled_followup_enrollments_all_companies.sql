-- Keep sequence priority, delivery checks and batch limits unchanged.
do $migration$
declare
  target regprocedure := 'public.live_followup_candidates_v2(bigint,integer)'::regprocedure;
  original text := pg_get_functiondef(target);
  scoped constant text := $filter$    -- JCezar: cancelled enrollments cannot be queued again (unique sequence/lead).
    -- Filter after sequence ranking, before the per-company batch limit.
    and not exists (
      select 1
      from public.followup_enrollments_v2 cancelled
      where c.id_empresa = 32
        and cancelled.sequence_id = c.sequence_id
        and cancelled.lead_id = c.id
        and cancelled.status = 'cancelled'
    )$filter$;
  shared constant text := $filter$    -- Cancelled enrollments cannot be queued again (unique sequence/lead).
    -- Filter after sequence ranking, before the per-company batch limit.
    and not exists (
      select 1
      from public.followup_enrollments_v2 cancelled
      where cancelled.sequence_id = c.sequence_id
        and cancelled.lead_id = c.id
        and cancelled.status = 'cancelled'
    )$filter$;
begin
  if array_length(string_to_array(original, scoped), 1) is distinct from 2 then
    raise exception 'Expected exactly one JCezar follow-up exclusion. Review the current function.';
  end if;

  execute replace(original, scoped, shared);
end
$migration$;
