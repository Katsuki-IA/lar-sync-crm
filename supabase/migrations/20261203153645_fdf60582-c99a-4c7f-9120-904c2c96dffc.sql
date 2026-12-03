do $$
declare d text := pg_get_functiondef('public.gloria_conciliacao(date,date)'::regprocedure);
begin
  d := replace(d, '    ) else false end ia',
'      or exists(select 1 from lead l join n8n_chat_conversas n on n.numero=l.numero||l.id_empresa::text
        and n.type=''ai'' and n.time>=x.created_at - interval ''1 hour''
        where l.id_crm=x.id::text and l.id_empresa=x.id_empresa)
    ) else false end ia');
  if position('n8n_chat_conversas' in d)=0 then raise exception 'patch not applied'; end if;
  execute d;
end $$;
revoke all on function public.gloria_conciliacao(date, date) from public, anon, authenticated;
grant execute on function public.gloria_conciliacao(date, date) to service_role;