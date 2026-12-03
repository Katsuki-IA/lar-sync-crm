do $$
declare d text := pg_get_functiondef('public.gloria_conciliacao(date,date)'::regprocedure);
begin
  d := replace(d, 'w.to_wa_id=x.fone', 'w.to_wa_id = any(array[x.fone, public.crm_phone_match_key(x.fone)])');
  if position('crm_phone_match_key' in d)=0 then raise exception 'patch not applied'; end if;
  execute d;
end $$;
revoke all on function public.gloria_conciliacao(date, date) from public, anon, authenticated;
grant execute on function public.gloria_conciliacao(date, date) to service_role;