-- crm_ingest_meta_lead_exact_v1 links the Meta row after inserting the CRM
-- lead and queue item, before either becomes visible to the sender.
create or replace function private.cincon_skip_old_meta()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare submitted timestamptz;
begin
 begin
  submitted:=(new.raw_data#>>'{lead,created_time}')::timestamptz;
 exception when data_exception then submitted:=null;
 end;
 if (submitted at time zone 'America/Sao_Paulo')::date <
    (new.created_at at time zone 'America/Sao_Paulo')::date then
  update public.fila_leads f set status='skipped',verificado='1',processed_at=now(),
    last_error='Cincon: formulário Meta recuperado de dia anterior'
  where f.id_empresa=46 and f.crm_provider='Hub' and f.id_lead=new.crm_lead_id::text
    and f.status='pending' and f.created_at=new.created_at
    and exists(select 1 from public.crm_leads c where c.id=new.crm_lead_id
      and c.id_empresa=46 and c.created_at=new.created_at);
 end if;
 return new;
end $$;
revoke all on function private.cincon_skip_old_meta() from public,anon,authenticated;
create or replace trigger cincon_skip_old_meta after update of crm_lead_id on public.crm_meta_leads
for each row when (new.id_empresa=46 and old.crm_lead_id is null and new.crm_lead_id is not null
 and new.raw_data->>'source'='meta_recovery')
execute function private.cincon_skip_old_meta();
