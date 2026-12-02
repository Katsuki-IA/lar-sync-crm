-- Use the existing completion worker and isolate the additional checks by an event marker.
insert into public.followup_completion_policies_v2
  (sequence_id,enabled,qualified_enabled,qualified_mark_as_lost,unqualified_enabled,unqualified_mark_as_lost,
   dispatch_delay_minutes,cancellation_reason_name)
select id,true,true,true,true,true,60,'Parou de responder'
from public.followup_sequences_v2 where id_empresa in (2,23) and status='active'
on conflict(sequence_id) do update set enabled=true,qualified_enabled=true,qualified_mark_as_lost=true,
  unqualified_enabled=true,unqualified_mark_as_lost=true,dispatch_delay_minutes=60,
  cancellation_reason_name='Parou de responder';

update public.crm_lead_dispatch_settings cfg set external_stage_lost_id=s.lost::text
from public.steps_cv_crm s where s.id_empresa=cfg.id_empresa and cfg.id_empresa in(2,23,30)
  and cfg.external_stage_lost_id is null;

create function private.harmonia_mark_final() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.id_empresa in (2,23,30) and (new.id_empresa<>30 or new.classification='unqualified')
     and new.payload_snapshot->>'mark_as_lost'='true' and new.payload_snapshot->>'final_step_order'='4' then
    new.payload_snapshot:=new.payload_snapshot||jsonb_build_object('harmonia_silence_hour',true,
      'cancellation_reason_name','Parou de responder','cancellation_reason_id',null,
      'send_to_queue',false,'queue_id',null);
    new.scheduled_at:=greatest(new.scheduled_at,now()+interval '1 hour');
  end if;
  return new;
end $$;
create trigger harmonia_mark_final before insert on public.followup_completion_events_v2
  for each row execute function private.harmonia_mark_final();

create table private.harmonia_final_check(
  event_id bigint primary key references public.followup_completion_events_v2(id) on delete cascade,
  request_id bigint not null, requested_at timestamptz not null
);
revoke all on private.harmonia_final_check from public,anon,authenticated;

-- A reply to the fourth message cancels its loss even if the customer later goes silent.
create function private.harmonia_final_local(e public.followup_completion_events_v2) returns text
language plpgsql stable set search_path='' as $$
declare l public.lead; d public.followup_dispatches_v2; sent timestamptz;
begin
  select * into l from public.lead where id=e.lead_id and id_empresa=e.id_empresa;
  select * into d from public.followup_dispatches_v2 where id=e.final_dispatch_id and lead_id=e.lead_id and id_empresa=e.id_empresa;
  if l.id is null or d.id is null or nullif(l.id_crm,'') is null or d.dry_run then return 'invalid link'; end if;
  if l.status is distinct from 'ativo' or l.atendimento_humano or l.wa_conversation_assigned_to is not null
    or (e.id_empresa=30 and l.qualificado=1)
    or exists(select from public.agendamento where id_lead=l.id and deleted_at is null)
    or public.wa_marketing_is_opted_out(l.id_empresa,null,l.numero) then return 'protected lead'; end if;
  select min(coalesce(a.sent_at,a.delivered_at,a.read_at,a.accepted_at)) into sent
    from public.followup_attempts_v2 a where a.dispatch_id=d.id and a.status in ('sent','delivered','read');
  if d.status in ('failed','cancelled','confirmation_timeout') and sent is null then return 'send unconfirmed'; end if;
  if exists(select from private.qualification_v3_state where company_id=l.id_empresa and lead_id=l.id
      and message_at>=d.sent_to_meta_at)
    or exists(select from public.n8n_chat_conversas where id_empresa=l.id_empresa and type='human'
      and telefone=l.numero and coalesce(time,created_at)>=d.sent_to_meta_at)
    or exists(select from public.wa_messages m where m.tenant_id=l.id_empresa and m.direction='inbound'
      and (m.wa_identity_id=l.wa_identity_id or m.from_wa_id=l.numero)
      and coalesce(m.timestamp_meta,m.created_at)>=d.sent_to_meta_at) then return 'customer replied'; end if;
  if sent is null or now()<greatest(sent,d.sent_to_meta_at)+interval '1 hour' then return 'wait'; end if;
  return 'ready';
end $$;

-- Check the current CV record immediately before releasing a loss to the normal worker.
create function private.harmonia_prepare_final() returns void language plpgsql security definer set search_path='' as $$
declare e public.followup_completion_events_v2; l public.lead; s public.steps_cv_crm;
  c public.credentials; v private.harmonia_final_check; r net._http_response; cv jsonb; reason text; req bigint;
begin
  for e in select * from public.followup_completion_events_v2 where status='pending' and scheduled_at<=now()
    and payload_snapshot @> '{"harmonia_silence_hour":true}'
    order by scheduled_at,id limit 100 for update skip locked loop
    reason:=private.harmonia_final_local(e);
    if reason='wait' then
      update public.followup_completion_events_v2 set scheduled_at=now()+interval '1 minute' where id=e.id;
      continue;
    end if;
    if reason='ready' then
      select * into strict l from public.lead where id=e.lead_id and id_empresa=e.id_empresa;
      select * into strict s from public.steps_cv_crm where id_empresa=e.id_empresa;
      select * into v from private.harmonia_final_check where event_id=e.id;
      if not found or v.requested_at<now()-interval '3 minutes' then
        select * into strict c from public.credentials where id_empresa=e.id_empresa and rtrim(cv_crm_url,'/')='https://harmonia.cvcrm.com.br';
        req:=net.http_get('https://harmonia.cvcrm.com.br/api/v1/comercial/leads',jsonb_build_object('idlead',l.id_crm),
          jsonb_build_object('email',c.cv_crm_email,'token',c.cv_crm_token,'origemcv','gestor'),10000);
        insert into private.harmonia_final_check values(e.id,req,now()) on conflict(event_id)
          do update set request_id=excluded.request_id,requested_at=excluded.requested_at;
        continue;
      end if;
      select * into r from net._http_response where id=v.request_id;
      if not found or r.status_code is distinct from 200 then continue; end if;
      cv:=r.content::jsonb#>'{leads,0}';
      if cv->>'idlead' is distinct from l.id_crm or regexp_replace(coalesce(cv->>'telefone',''),'[^0-9]','','g')
        is distinct from regexp_replace(l.numero,'[^0-9]','','g') then reason:='CV identity mismatch';
      elsif coalesce(cv#>>'{situacao,id}','') not in(s.base::text,s.contacted::text,s.responded::text)
        or cv#>>'{corretor,id}' is not null or cv#>>'{imobiliaria,id}' is not null then reason:='protected CV stage or owner';
      else
        update public.followup_completion_events_v2 set payload_snapshot=payload_snapshot||
          jsonb_build_object('harmonia_cv_checked_at',now()) where id=e.id;
        continue;
      end if;
    end if;
    update public.followup_completion_events_v2 set status='dead',processed_at=now(),
      last_error='Perda não aplicada: '||reason where id=e.id;
  end loop;
end $$;
revoke all on function private.harmonia_prepare_final(),private.harmonia_final_local(public.followup_completion_events_v2),
 private.harmonia_mark_final() from public,anon,authenticated;

do $migration$
declare original text; edited text;
begin
  original:=pg_get_functiondef('public.claim_followup_completion_events_v2(text,integer)'::regprocedure);
  edited:=replace(original,'where e.scheduled_at <= now()', $guard$where e.scheduled_at <= now()
      and (not (e.payload_snapshot @> '{"harmonia_silence_hour":true}') or
        ((e.payload_snapshot->>'harmonia_cv_checked_at')::timestamptz>now()-interval '2 minutes'
         and private.harmonia_final_local(e)='ready'))$guard$);
  if original=edited then raise exception 'Unexpected completion claim definition'; end if;
  execute edited;
end $migration$;
-- The existing worker role already calls the claim function; grant access to its predicate.
grant execute on function private.harmonia_final_local(public.followup_completion_events_v2) to service_role;
select cron.schedule('harmonia-final-check','30 seconds','select private.harmonia_prepare_final()');
