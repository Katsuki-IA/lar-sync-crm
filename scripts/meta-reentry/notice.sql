create table private.meta_reentry_notices (
  meta_id uuid primary key references public.crm_meta_leads(id) on delete cascade,
  company_id bigint not null references public.empresa_dados(id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','processing','sent','skipped','failed','uncertain')),
  claim_token uuid,
  claimed_at timestamptz,
  destination text,
  message_id text,
  detail text
);
alter table private.meta_reentry_notices enable row level security;
revoke all on private.meta_reentry_notices from public, anon, authenticated;
create index meta_reentry_pending on private.meta_reentry_notices(created_at) where status='pending';

create function private.capture_meta_reentry_notice() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  -- The Meta ingest RPC writes the submission and its activity in one transaction.
  insert into private.meta_reentry_notices(meta_id,company_id)
  select m.id,m.id_empresa from public.crm_meta_leads m
  join public.crm_leads c on c.id=m.crm_lead_id and c.id_empresa=m.id_empresa
  where m.lead_id_meta=new.metadata->>'meta_lead_id' and c.id=new.lead_id
    and m.created_at=now()
  on conflict(meta_id) do nothing;
  return new;
end;
$$;
revoke all on function private.capture_meta_reentry_notice() from public, anon, authenticated;
create trigger capture_meta_reentry_notice after insert on public.crm_lead_activities
for each row when (new.tipo='meta_resubmission' and new.metadata->>'source'='meta_webhook')
execute function private.capture_meta_reentry_notice();

create function private.claim_meta_reentry_notice()
returns table(alert_id uuid, claim_token uuid, group_id text, lead_name text, lead_phone text,
  history_token text, company_access_code text)
language plpgsql security invoker set search_path='' as $$
declare
  notice private.meta_reentry_notices;
begin
  update private.meta_reentry_notices n set status='uncertain',detail='Conferir recibo antes de reenviar'
  where n.status='processing' and n.claimed_at<now()-interval '10 minutes';
  for notice in select n.* from private.meta_reentry_notices n where n.status='pending'
    order by n.created_at,n.meta_id limit 5 for update skip locked
  loop
    select btrim(e.id_group),c.nome,c.telefone,c.historico_token::text,e.codigo_hub::text
      into group_id,lead_name,lead_phone,history_token,company_access_code
    from public.crm_meta_leads m
    join public.crm_leads c on c.id=m.crm_lead_id and c.id_empresa=m.id_empresa
    join public.empresa_dados e on e.id=m.id_empresa
    where m.id=notice.meta_id and m.id_empresa=notice.company_id;
    if group_id is null or group_id !~ '^[0-9]+(-[0-9]+)?@g\.us$' then
      update private.meta_reentry_notices set status='skipped',detail='Lead ou grupo indisponível'
      where meta_id=notice.meta_id;
      continue;
    end if;
    alert_id:=notice.meta_id;
    claim_token:=gen_random_uuid();
    update private.meta_reentry_notices n set status='processing',claimed_at=now(),
      claim_token=claim_meta_reentry_notice.claim_token,destination=group_id where n.meta_id=notice.meta_id;
    return next;
  end loop;
end;
$$;
revoke all on function private.claim_meta_reentry_notice() from public, anon, authenticated;
grant select,update on private.meta_reentry_notices to service_role;
grant execute on function private.claim_meta_reentry_notice() to service_role;
