-- Candidato para homologação. Nenhuma empresa recebe autorização de envio neste script.
begin;
alter table public.crm_lead_dispatch_settings
  add column if not exists cv_distribution_queue_followup_id text
    check (cv_distribution_queue_followup_id ~ '^[1-9][0-9]{0,14}$'),
  add column if not exists cv_distribution_queue_visit_id text
    check (cv_distribution_queue_visit_id ~ '^[1-9][0-9]{0,14}$'),
  add column if not exists continue_ai_after_followup_dispatch boolean not null default true;

create table if not exists private.hub_followup_rollout (
  id_empresa bigint primary key references public.empresa_dados(id),
  live boolean not null default false,
  starts_at timestamptz not null default now()
);
create table if not exists private.hub_followup_decisions (
  event_id bigint primary key,
  id_empresa bigint not null,
  crm_lead_id bigint,
  reason text not null,
  job_id uuid unique,
  created_at timestamptz not null default now()
);
revoke all on private.hub_followup_rollout, private.hub_followup_decisions from public, anon, authenticated;

-- A categoria é a do envio, nunca uma classificação recalculada no futuro.
create or replace view private.hub_followup_candidates as
select e.id event_id, e.id_empresa, c.id crm_lead_id, s.step_order, e.created_at,
  e.created_at + make_interval(mins => cfg.dispatch_delay_minutes) due_at,
  cfg.updated_at config_version, ed.default_crm destination,
  cfg.continue_ai_after_followup_dispatch keep_ai,
  case when ed.default_crm in ('cv','cv_crm') then cfg.cv_distribution_queue_followup_id end cv_queue,
  case
    when e.status <> 'completed' or e.event_type <> 'sent' or e.crm_provider <> 'hub'
      or d.dry_run is not false or d.sent_to_meta_at is null or d.failed_at is not null
      or d.status in ('failed','cancelled','confirmation_timeout') then 'invalid_event'
    when lower(trim(coalesce(cred.default_crm,''))) not in ('hub','katsuki')
      or coalesce(ed.default_crm,'') in ('','hub','katsuki','katsuki_crm')
      or exists(select 1 from private.hub_internal_crm_settings m where m.id_empresa=e.id_empresa and m.enabled)
      then 'not_external'
    when c.id is null or (c.lead_id is not null and c.lead_id <> l.id) then 'invalid_link'
    when s.step_order not between 1 and 4 or s.is_active is not true
      or e.crm_stage_id is null or st.id is null or st.nome <> 'Follow Up '||s.step_order
      or st.id is distinct from case
        when d.conversation_context='no_reply' then cfg.stage_without_contact_id
        when d.conversation_context in ('engaged','scheduling') then cfg.stage_with_contact_id
      end then 'other_stage'
    when exists(select 1 from public.followup_completion_events_v2 p
      where p.id_empresa=e.id_empresa and p.lead_id=e.lead_id and p.final_dispatch_id=d.id)
      then 'completion_has_priority'
    when c.crm_stage_id is distinct from st.id or l.atendimento_humano is true
      or coalesce(lower(l.status),'') not in ('ativo','agendando') then 'lead_changed'
    when exists(select 1 from public.crm_external_crm_send_logs g
      where g.id_empresa=e.id_empresa and g.lead_id=c.id and g.status='sent') then 'already_sent'
    when cfg.dispatch_delay_minutes is null or cfg.dispatch_delay_minutes not between 0 and 10080 then 'invalid_delay'
    else 'eligible'
  end reason
from public.followup_crm_events_v2 e
join public.followup_dispatches_v2 d on d.id=e.dispatch_id and d.id_empresa=e.id_empresa and d.lead_id=e.lead_id
join public.followup_steps_v2 s on s.id=d.step_id and s.sequence_id=d.sequence_id
join public.followup_sequences_v2 seq on seq.id=d.sequence_id and seq.id_empresa=e.id_empresa
join public.empresa_dados ed on ed.id=e.id_empresa
join public.credentials cred on cred.id_empresa=e.id_empresa
join public.lead l on l.id=e.lead_id and l.id_empresa=e.id_empresa
left join public.crm_leads c on c.id_empresa=l.id_empresa and c.id=case
  when l.id_crm::text ~ '^[1-9][0-9]{0,17}$' then l.id_crm::bigint end
left join public.crm_lead_dispatch_settings cfg on cfg.id_empresa=e.id_empresa
left join public.crm_stages st on st.id_empresa=e.id_empresa
  and st.ativo and st.id::text=e.crm_stage_id;
revoke all on private.hub_followup_candidates from public, anon, authenticated;

create or replace function private.hub_followup_completed() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  gate private.hub_followup_rollout;
  r private.hub_followup_candidates;
  job public.crm_external_dispatch_queue;
  request_body jsonb;
begin
  select * into gate from private.hub_followup_rollout where id_empresa=new.id_empresa;
  if not found or new.created_at < gate.starts_at then return new; end if;
  insert into private.hub_followup_decisions(event_id,id_empresa,reason)
    values(new.id,new.id_empresa,'invalid_link') on conflict do nothing;
  if not found then return new; end if;
  select * into r from private.hub_followup_candidates where event_id=new.id;
  if not found then return new; end if;
  if r.reason='eligible' then
    perform pg_advisory_xact_lock(r.crm_lead_id);
    request_body:=jsonb_build_object('leadId',r.crm_lead_id,'idEmpresa',r.id_empresa,
      'hubFollowupEvent',r.event_id,'configVersion',r.config_version,'destination',r.destination);
    -- Mesmo lock da fila existente. Não mesclar payloads de outros gatilhos.
    select q.* into job from public.crm_external_dispatch_queue q
      where q.id_empresa=r.id_empresa and q.crm_lead_id=r.crm_lead_id
        and q.status in ('pending','processing','sent')
      order by q.status='sent' desc, q.status='processing' desc limit 1 for update;
    if found then
      if gate.live and job.status='pending' and job.trigger_type='qualified'
        and job.payload->>'enforceQualificationRule'='true'
        and not (job.payload ? 'qualificationFallback') then
        -- crm_prepare_qualified_dispatch restaura este pedido se a qualificação cair.
        update public.crm_external_dispatch_queue set payload=payload||jsonb_build_object(
          'qualificationFallback',jsonb_build_object('trigger_type','followup',
          'trigger_reference','FUP'||r.step_order,'scheduled_at',r.due_at,'payload',request_body))
          where id=job.id;
        r.reason:='qualification_fallback';
      else
        job.id:=null;
        r.reason:='existing_job';
      end if;
    elsif not gate.live then
      r.reason:='would_enqueue';
    else
      job:=public.crm_enqueue_external_dispatch(r.id_empresa,r.crm_lead_id,r.due_at,
        'followup','FUP'||r.step_order,request_body,3);
      r.reason:='queued';
    end if;
  end if;
  update private.hub_followup_decisions set reason=r.reason,job_id=job.id,crm_lead_id=r.crm_lead_id
   where event_id=new.id;
  return new;
exception when others then
  -- Não repetir a gravação de atividade no n8n por uma falha de integração.
  insert into private.hub_followup_decisions(event_id,id_empresa,reason)
    values(new.id,new.id_empresa,'queue_error_'||sqlstate) on conflict do nothing;
  return new;
end $$;
revoke all on function private.hub_followup_completed() from public, anon, authenticated;
drop trigger if exists hub_followup_completed on public.followup_crm_events_v2;
create trigger hub_followup_completed after update of status on public.followup_crm_events_v2
for each row when (old.status='processing' and new.status='completed'
  and new.event_type='sent' and new.crm_provider='hub')
execute function private.hub_followup_completed();

create or replace function public.hub_prepare_followup_dispatch(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  q public.crm_external_dispatch_queue;
  r private.hub_followup_candidates;
  reason_code text;
begin
  select * into q from public.crm_external_dispatch_queue where id=p_job_id for update;
  if not found or q.status<>'processing' or q.trigger_type<>'followup'
     or not (q.payload ? 'hubFollowupEvent') then return '{"action":"skipped"}'; end if;
  select v.* into r from private.hub_followup_candidates v
    join private.hub_followup_decisions a on a.event_id=v.event_id and a.job_id=q.id
    join private.hub_followup_rollout g on g.id_empresa=v.id_empresa and g.live and g.starts_at<=v.created_at
    where v.id_empresa=q.id_empresa and v.crm_lead_id=q.crm_lead_id
      and v.event_id::text=q.payload->>'hubFollowupEvent'
      and v.destination=q.payload->>'destination'
      and v.config_version=(q.payload->>'configVersion')::timestamptz
      and q.trigger_reference='FUP'||v.step_order;
  reason_code:=case
    when not found then 'rule_changed'
    when r.reason<>'eligible' then r.reason
    when r.due_at>now() then 'not_due'
    when exists(select 1 from public.crm_external_dispatch_queue j where j.id<>q.id and
      j.id_empresa=q.id_empresa and j.crm_lead_id=q.crm_lead_id and j.status in ('processing','sent','pending'))
      then 'existing_job'
  end;
  if reason_code is not null then
    update public.crm_external_dispatch_queue set status='cancelled',processed_at=now(),
      locked_at=null,last_error=reason_code where id=q.id;
    update private.hub_followup_decisions set reason=reason_code where job_id=q.id;
    return jsonb_build_object('action','cancelled','reason',reason_code);
  end if;
  return jsonb_build_object('action','send','payload',jsonb_strip_nulls(jsonb_build_object(
    'leadId',q.crm_lead_id,'idEmpresa',q.id_empresa,'hubFollowupEvent',r.event_id,
    'continueFollowupAI',r.keep_ai,'cvDistributionQueueId',r.cv_queue,
    'additionalTags',jsonb_build_array(q.trigger_reference))));
end $$;
revoke all on function public.hub_prepare_followup_dispatch(uuid) from public,anon,authenticated;
grant execute on function public.hub_prepare_followup_dispatch(uuid) to service_role;
commit;
