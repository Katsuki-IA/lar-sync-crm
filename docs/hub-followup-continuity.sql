-- Requer hub-followup-v2-candidato.sql. Só afeta novas confirmações do envio por etapa.
begin;
alter table public.crm_lead_dispatch_settings
  add column if not exists continue_cadence_after_followup_dispatch boolean not null default false;

create or replace function private.hub_followup_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  origin public.followup_dispatches_v2;
  keep_cadence boolean;
begin
  -- Vincular pelo evento, pedido e empresa. O mesmo pedido pode ter sido usado
  -- temporariamente pela qualificação, que tem sua própria regra de continuidade.
  select d.* into origin
  from private.hub_followup_decisions a
  join public.followup_crm_events_v2 e on e.id=a.event_id and e.id_empresa=a.id_empresa
  join public.followup_dispatches_v2 d on d.id=e.dispatch_id and d.lead_id=e.lead_id
    and d.id_empresa=e.id_empresa and not d.dry_run
  where a.job_id=new.id and a.id_empresa=new.id_empresa and a.crm_lead_id=new.crm_lead_id
    and a.event_id::text=new.payload->>'hubFollowupEvent'
    and e.event_type='sent' and e.status='completed' and e.crm_provider='hub';
  if not found then return new; end if;

  select cfg.continue_ai_after_followup_dispatch and cfg.continue_cadence_after_followup_dispatch
    into keep_cadence from public.crm_lead_dispatch_settings cfg where cfg.id_empresa=new.id_empresa;
  if keep_cadence is true then return new; end if;

  -- A inscrição é única por sequência e lead. Não modificar o atendimento,
  -- outras cadências nem disparos que já foram enviados ao WhatsApp.
  update public.followup_enrollments_v2
    set status='cancelled',cancelled_at=now(),updated_at=now(),
        cancellation_reason='hub_followup_exported'
    where id=origin.enrollment_id and lead_id=origin.lead_id
      and sequence_id=origin.sequence_id and status='active';
  if found then
    update public.followup_dispatches_v2
      set status='cancelled',completed_at=now(),updated_at=now(),
          cancellation_reason='hub_followup_exported'
      where enrollment_id=origin.enrollment_id and id_empresa=origin.id_empresa
        and lead_id=origin.lead_id and sequence_id=origin.sequence_id and id<>origin.id
        and status='queued' and sent_to_meta_at is null and not dry_run;
  end if;
  return new;
exception when others then
  -- Uma falha ao encerrar a cadência não pode desfazer o recibo e repetir o envio.
  raise warning 'hub_followup_after_receipt job % SQLSTATE %',new.id,sqlstate;
  update private.hub_followup_decisions set reason='stop_error_'||sqlstate where job_id=new.id;
  return new;
end $$;
revoke all on function private.hub_followup_after_receipt() from public,anon,authenticated;
drop trigger if exists hub_followup_after_receipt on public.crm_external_dispatch_queue;
create trigger hub_followup_after_receipt after update of status on public.crm_external_dispatch_queue
for each row when (old.status='processing' and new.status='sent' and new.trigger_type='followup'
  and new.trigger_reference in ('FUP1','FUP2','FUP3','FUP4') and new.payload ? 'hubFollowupEvent')
execute function private.hub_followup_after_receipt();
commit;
