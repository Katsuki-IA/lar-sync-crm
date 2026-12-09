-- Superadmin only. Contact details limited to overdue active leads.
alter table private.ar_cv_portfolio add column if not exists phone text;
alter table private.ar_cv_stage add column if not exists phone text;
create or replace function private.ar_cv_summary() returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,private as $$
declare result jsonb;
begin
 if not exists(select 1 from public.crm_users u where u.auth_user_id=auth.uid()
  and u.active and u.role='super_admin') or not exists(select 1 from public.hub_company_modules where id_empresa=19 and crm)
 then raise exception 'Acesso restrito' using errcode='42501';end if;
 with snapshot as (
  select published, failure is not null as stale, started is not null as refreshing,
   (published at time zone 'America/Sao_Paulo')::date as day from ar_cv_state
 ), grouped as (
  select b.broker,b.label,t.team,t.manager,t.manager_id,p.stage,p.stage_name,
   count(p.lead) as total,
   count(*) filter(where s.day-p.last_record::date between 0 and 7) as recent,
   count(*) filter(where s.day-p.last_record::date between 8 and 30) as overdue,
   count(*) filter(where s.day-p.last_record::date>30) as critical,
   count(p.lead) filter(where p.last_record is null or p.last_record::date>s.day) as unknown,
   coalesce(jsonb_agg(jsonb_build_object('phone',p.phone,'id',p.lead,'days',s.day-p.last_record::date,
     'date',to_char(p.last_record,'DD/MM/YYYY')) order by p.last_record,p.lead)
     filter(where p.stage not in (3,6) and s.day-p.last_record::date>30),'[]'::jsonb) as priorities
  from ar_cv_broker b join ar_cv_team t using(manager_id) cross join snapshot s
  left join ar_cv_portfolio p on p.broker=b.broker
  group by b.broker,t.manager_id,p.stage,p.stage_name
 )
 select to_jsonb(s)||jsonb_build_object('rows',(select jsonb_agg(g order by team,label,stage) from grouped g))
 into result from snapshot s;
 return result;
end $$;
revoke all on function private.ar_cv_summary() from public,anon;
grant execute on function private.ar_cv_summary() to authenticated;
create or replace function public.hub_ar_cv_summary() returns jsonb language sql stable security invoker
set search_path='' as $$select private.ar_cv_summary()$$;
revoke all on function public.hub_ar_cv_summary() from public,anon;
grant execute on function public.hub_ar_cv_summary() to authenticated;
