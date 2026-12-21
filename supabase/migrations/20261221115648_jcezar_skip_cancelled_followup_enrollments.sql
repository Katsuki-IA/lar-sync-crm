-- Preserve the deployed gates, privileges and retry rules. Only adjust live selection.
do $migration$
declare
  target regprocedure := 'public.live_followup_candidates_v2(bigint,integer)'::regprocedure;
  original text := pg_get_functiondef(target);
  anchor constant text := '  where c.sequence_priority = 1';
  exclusion constant text := $filter$
    -- JCezar: cancelled enrollments cannot be queued again (unique sequence/lead).
    -- Filter after sequence ranking, before the per-company batch limit.
    and not exists (
      select 1
      from public.followup_enrollments_v2 cancelled
      where c.id_empresa = 32
        and cancelled.sequence_id = c.sequence_id
        and cancelled.lead_id = c.id
        and cancelled.status = 'cancelled'
    )$filter$;
begin
  if array_length(string_to_array(original, anchor), 1) is distinct from 2
     or position(exclusion in original) > 0 then
    raise exception 'Unexpected follow-up candidate query. Review before applying.';
  end if;

  execute replace(original, anchor, anchor || exclusion);
end
$migration$;
