-- Instalar antes de provisionar o primeiro gestor. Reaplicável.
begin;
create table if not exists public.hub_anapro_portfolios (
  company_id bigint primary key references public.empresa_dados(id),
  manager_uid uuid not null unique references auth.users(id),
  phone text check(phone ~ '^[1-9][0-9]{9,14}$'),
  weekly boolean not null default false check(not weekly or phone is not null),
  source_date date, records jsonb not null default '[]',
  teams jsonb not null default '{}',
  revision bigint not null default 0,
  check(jsonb_typeof(records)='array' and jsonb_array_length(records)<=10000),
  check(jsonb_typeof(teams)='object'),
  check(jsonb_array_length(records)=0 or source_date is not null)
);
alter table public.hub_anapro_portfolios enable row level security;
revoke all on public.hub_anapro_portfolios from public,anon,authenticated;
grant select,update(records,source_date,teams,weekly) on public.hub_anapro_portfolios to authenticated;
drop policy if exists anapro_manager on public.hub_anapro_portfolios;
create policy anapro_manager on public.hub_anapro_portfolios for all to authenticated
using (manager_uid=(select auth.uid()) and exists(select 1 from public.crm_users u
 where u.auth_user_id=(select auth.uid()) and u.id_empresa=company_id and u.active and u.role::text in ('manager','gestor')))
with check (manager_uid=(select auth.uid()) and exists(select 1 from public.crm_users u
 where u.auth_user_id=(select auth.uid()) and u.id_empresa=company_id and u.active and u.role::text in ('manager','gestor')));
create or replace function private.anapro_revision() returns trigger language plpgsql set search_path='' as $$
begin
 if new.source_date < old.source_date or new.source_date > (now() at time zone 'America/Sao_Paulo')::date then
   raise exception 'Verifique a data da exportação';
 end if;
 new.revision:=old.revision+1;
 return new;
end $$;
drop trigger if exists anapro_revision on public.hub_anapro_portfolios;
create trigger anapro_revision before update on public.hub_anapro_portfolios for each row execute function private.anapro_revision();

create table if not exists private.anapro_dispatch (
 company_id bigint not null references public.hub_anapro_portfolios(company_id),
 week_of date not null, id uuid unique not null default gen_random_uuid(), lease uuid not null default gen_random_uuid(),
 state text not null default 'processing', claimed_at timestamptz not null default now(), provider_id text,
 primary key(company_id,week_of)
);
-- The existing periodic Secretary worker polls this queue using its verified company token.
create or replace function private.hub_anapro_weekly(p_token text,p_job uuid default null,p_lease uuid default null,p_state text default null,p_provider text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare config jsonb; portfolio public.hub_anapro_portfolios; job private.anapro_dispatch;
 local_now timestamp:=now() at time zone 'America/Sao_Paulo'; monday date:=date_trunc('week',local_now)::date;
begin
 config:=private.hub_secretary_runtime('worker',p_token);
 if config is null then raise exception 'Canal inválido'; end if;
 if p_job is not null then
   if p_state not in ('sent','failed','uncertain','rate_limited') or p_state is null then raise exception 'Estado inválido'; end if;
   update private.anapro_dispatch set state=p_state,provider_id=p_provider where id=p_job and lease=p_lease
     and company_id=(config->>'company')::bigint and state='processing';
   return null;
 end if;
 select p.* into portfolio from public.hub_anapro_portfolios p join public.crm_users u on u.auth_user_id=p.manager_uid
 where p.company_id=(config->>'company')::bigint and u.id_empresa=p.company_id and u.active and u.role::text in ('manager','gestor')
 and p.weekly and p.phone is not null and p.source_date between local_now::date-6 and local_now::date
 and jsonb_array_length(p.records)>0 and local_now >= monday + time '09:00';
 if not found then return null; end if;
 insert into private.anapro_dispatch(company_id,week_of) values(portfolio.company_id,monday)
 on conflict(company_id,week_of) do update set lease=gen_random_uuid(),state='processing',claimed_at=now()
 where anapro_dispatch.state='rate_limited' and anapro_dispatch.claimed_at<now()-interval '1 hour'
 returning * into job;
 if not found then return null; end if;
 return jsonb_build_object('id',job.id,'lease',job.lease,'instance',config->>'instance','phone',portfolio.phone,
 'records',portfolio.records,'teams',portfolio.teams,'source_date',portfolio.source_date);
end $$;
create or replace function public.hub_anapro_weekly(p_token text,p_job uuid default null,p_lease uuid default null,p_state text default null,p_provider text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select private.hub_anapro_weekly(p_token,p_job,p_lease,p_state,p_provider)
$$;
revoke all on function private.hub_anapro_weekly(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function private.hub_anapro_weekly(text,uuid,uuid,text,text) to service_role;
revoke all on function public.hub_anapro_weekly(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.hub_anapro_weekly(text,uuid,uuid,text,text) to service_role;
commit;
