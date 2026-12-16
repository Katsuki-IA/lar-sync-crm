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
    when ig.internal_only and (
      coalesce(ed.default_crm,'') not in ('katsuki','katsuki_crm')
      or lower(trim(coalesce(cred.default_crm,''))) not in ('','hub','katsuki')
      or not exists(select 1 from private.hub_internal_crm_settings m
                    join public.hub_company_modules h using(id_empresa)
                    where m.id_empresa=e.id_empresa and m.enabled and h.crm and h.atendimento_ia)
    ) then 'internal_disabled'
    when ig.internal_only and st.module is distinct from 'ia' then 'other_stage'
    when ig.internal_only and (
      c.qualificado=2 or case when l.last_message_timestamp ~ '^([0-9]{10}|[0-9]{13})$'
        then to_timestamp(l.last_message_timestamp::bigint /
          case when length(l.last_message_timestamp)=13 then 1000.0 else 1 end) > d.sent_to_meta_at
        else false end
    ) then 'lead_changed'
    when not coalesce(ig.internal_only,false) and (
      lower(trim(coalesce(cred.default_crm,''))) not in ('hub','katsuki')
      or coalesce(ed.default_crm,'') in ('','hub','katsuki','katsuki_crm')
      or exists(select 1 from private.hub_internal_crm_settings m where m.id_empresa=e.id_empresa and m.enabled))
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
left join private.hub_followup_rollout ig on ig.id_empresa=e.id_empresa
join public.credentials cred on cred.id_empresa=e.id_empresa
join public.lead l on l.id=e.lead_id and l.id_empresa=e.id_empresa
left join public.crm_leads c on c.id_empresa=l.id_empresa and c.id=case
  when l.id_crm::text ~ '^[1-9][0-9]{0,17}$' then l.id_crm::bigint end
left join public.crm_lead_dispatch_settings cfg on cfg.id_empresa=e.id_empresa
left join public.crm_stages st on st.id_empresa=e.id_empresa
  and st.ativo and st.id::text=e.crm_stage_id;
revoke all on private.hub_followup_candidates from public, anon, authenticated;

create or replace function public.hub_prepare_followup_dispatch(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  q public.crm_external_dispatch_queue;
  r private.hub_followup_candidates;
  reason_code text;
  receipt jsonb;
begin
  select * into q from public.crm_external_dispatch_queue where id=p_job_id for update;
  if not found or q.status<>'processing' or q.trigger_type<>'followup'
     or not (q.payload ? 'hubFollowupEvent') then return '{"action":"skipped"}'; end if;
  if q.payload->>'destination' in ('katsuki','katsuki_crm') then
    perform pg_advisory_xact_lock(hashtextextended('hub-commercial:'||q.id_empresa,0));
    perform 1 from public.crm_leads where id_empresa=q.id_empresa and id=q.crm_lead_id for update;
  end if;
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
  -- Internal jobs and their receipt commit together, never fall through to HTTP.
  if r.destination in ('katsuki','katsuki_crm') then
    receipt:=private.hub_dispatch_internal_crm(q.id_empresa,q.crm_lead_id,'followup');
    if receipt->>'handled' is distinct from 'true' or receipt->>'opportunity_id' is null then
      raise exception 'Envio interno sem oportunidade confirmada';
    end if;
    if r.keep_ai is false then
      update public.lead l set status='Enviado CRM',updated_at=now()
      from public.followup_crm_events_v2 e
      where e.id=r.event_id and e.id_empresa=r.id_empresa
        and l.id=e.lead_id and l.id_empresa=r.id_empresa and l.id_crm=q.crm_lead_id::text
        and l.atendimento_humano is not true and lower(l.status) in ('ativo','agendando');
    end if;
    update public.crm_external_dispatch_queue
      set status='sent',processed_at=now(),locked_at=null,last_error=null,
          payload=payload||jsonb_build_object('internalOpportunityId',receipt->>'opportunity_id')
      where id=q.id;
    return jsonb_build_object('action','sent','opportunity_id',receipt->>'opportunity_id');
  end if;
  return jsonb_build_object('action','send','payload',jsonb_strip_nulls(jsonb_build_object(
    'leadId',q.crm_lead_id,'idEmpresa',q.id_empresa,'hubFollowupEvent',r.event_id,
    'continueFollowupAI',r.keep_ai,'cvDistributionQueueId',r.cv_queue,
    'additionalTags',jsonb_build_array(q.trigger_reference))));
end $$;
revoke all on function public.hub_prepare_followup_dispatch(uuid) from public,anon,authenticated;
grant execute on function public.hub_prepare_followup_dispatch(uuid) to service_role;

-- Register only opted-in internal destinations. No external rollout is granted or replaced.
-- Module, destination, stage and contact rules are checked at enqueue and again at delivery.
create or replace function private.hub_register_internal_followup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.hub_followup_rollout(id_empresa,live,starts_at,internal_only)
  values(new.id_empresa,true,now(),true)
  on conflict(id_empresa) do nothing;
  return new;
end $$;
revoke all on function private.hub_register_internal_followup() from public,anon,authenticated;
create trigger register_internal_followup
after insert or update of enabled on private.hub_internal_crm_settings
for each row when (new.enabled is true)
execute function private.hub_register_internal_followup();

insert into private.hub_followup_rollout(id_empresa,live,starts_at,internal_only)
select m.id_empresa,true,now(),true
from private.hub_internal_crm_settings m
where m.enabled
on conflict(id_empresa) do nothing;
