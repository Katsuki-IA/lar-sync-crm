alter table private.kp_companies
  drop constraint kp_companies_daily_limit_check,
  add constraint kp_companies_daily_limit_check check (daily_limit between 1 and 30);

-- The opening worker polls once a minute. Compare minute buckets so that a
-- few seconds of polling jitter do not cost an extra minute on each opening.
create function private.kp_opening_interval(p_now timestamptz, p_limit integer)
returns interval language sql immutable strict set search_path='' as $$
  select make_interval(mins => (case extract(isodow from p_now at time zone 'America/Sao_Paulo')
                                  when 6 then 300 else 650 end) / p_limit)
$$;
revoke all on function private.kp_opening_interval(timestamptz,integer) from public,anon,authenticated;
grant execute on function private.kp_opening_interval(timestamptz,integer) to service_role;

do $migration$
declare
  definition text := pg_get_functiondef('private.kp_claim(text,timestamptz)'::regprocedure);
  old_gate text := 'cfg.last_opening_reserved_at + interval ''650 minutes''/cfg.daily_limit > p_now';
  new_gate text := 'date_trunc(''minute'',cfg.last_opening_reserved_at) + private.kp_opening_interval(p_now,cfg.daily_limit) > date_trunc(''minute'',p_now)';
begin
  if strpos(definition,old_gate)=0 then raise exception 'Unexpected prospect opening interval'; end if;
  execute replace(definition,old_gate,new_gate);
end $migration$;

update private.kp_companies set daily_limit=30 where id_empresa in (35,36);
