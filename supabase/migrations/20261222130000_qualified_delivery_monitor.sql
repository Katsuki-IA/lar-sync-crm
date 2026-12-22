-- Only failed deliveries and overdue qualifications enter this admin inbox.
-- No automatic retry. No customer or group messages from the monitor.
create index if not exists qualified_monitor_history on public.crm_external_dispatch_queue
  (crm_lead_id,id_empresa,created_at desc,id desc);
create table private.qualified_delivery_issues (
  lead_id bigint primary key references public.crm_leads(id) on delete cascade,
  company_id bigint not null,
  detected_at timestamptz not null default now()
);
create table private.qualified_silent_recoveries (
  dispatch_id uuid primary key references public.crm_external_dispatch_queue(id) on delete cascade,
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  previous_error text not null,
  previous_attempts integer not null
);
revoke all on private.qualified_delivery_issues, private.qualified_silent_recoveries from public, anon, authenticated;

-- Covers both the sent trigger and the already_exported branch in preparation.
create function private.guard_silent_qualification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from private.qualified_silent_recoveries r where r.dispatch_id=new.dispatch_id)
    then return null; end if;
  return new;
end $$;
create trigger guard_silent_qualification before insert on private.qualified_whatsapp_alerts
  for each row execute function private.guard_silent_qualification();

create function private.flag_failed_qualification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.qualified_delivery_issues(lead_id,company_id)
    values(new.crm_lead_id,new.id_empresa) on conflict(lead_id) do update set detected_at=now();
  return new;
end $$;
create trigger flag_failed_qualification after insert or update of status on public.crm_external_dispatch_queue
  for each row when (new.status='failed' and (new.trigger_type='qualified' or new.payload->>'enforceQualificationRule'='true'))
  execute function private.flag_failed_qualification();

create view private.unconfirmed_qualifications as
select l.id lead_id,l.id_empresa company_id,l.nome lead_name,e.nome company_name,
  q.id job_id,q.status,q.last_error,q.attempts,
  coalesce(q.processed_at,q.created_at,l.qualification_dispatch_started_at,l.updated_at) occurred_at,
  case when q.status='failed' and q.last_error like 'Envio qualificado sem identificação válida da fila%'
      then 'Identificador do envio ausente'
    when q.status='failed' then 'Falha no envio ao CRM'
    when q.last_error='qualification_review_pending' then 'Revisão de qualificação pendente'
    when q.id is null then 'Sem registro de envio'
    when q.status='cancelled' then 'Envio cancelado'
    else 'Envio atrasado' end reason,
  coalesce(q.status='failed' and q.last_error like 'Envio qualificado sem identificação válida da fila%'
    and q.trigger_type='qualified' and q.payload->>'enforceQualificationRule'='true'
    and q.payload->>'leadId'=l.id::text and q.payload->>'idEmpresa'=l.id_empresa::text
    and l.qualificado=1 and l.qualification_dispatch_started_at is not null
    and s.send_when_qualified and q.created_at>=l.qualification_dispatch_started_at - interval '1 minute'
    and not exists(select 1 from private.qualified_silent_recoveries r where r.dispatch_id=q.id)
    and not exists(select 1 from public.crm_external_dispatch_queue a where a.crm_lead_id=l.id and a.status in ('pending','processing'))
    and not exists(select 1 from private.qualified_whatsapp_alerts a where a.dispatch_id=q.id)
    and not exists(select 1 from public.crm_external_crm_send_logs a where a.lead_id=l.id and a.id_empresa=l.id_empresa)
    ,false) can_retry
from public.crm_leads l
join public.empresa_dados e on e.id=l.id_empresa
left join public.crm_lead_dispatch_settings s on s.id_empresa=l.id_empresa
left join lateral (
  select d.* from public.crm_external_dispatch_queue d where d.crm_lead_id=l.id and d.id_empresa=l.id_empresa
    and (d.trigger_type='qualified' or d.payload->>'enforceQualificationRule'='true')
  order by d.created_at desc,d.id desc limit 1
) q on true
where (l.qualificado=1 or exists(select 1 from public.crm_external_dispatch_queue f
  where f.crm_lead_id=l.id and f.status='failed'))
and (q.status='failed' or (
  l.qualificado=1 and s.send_when_qualified
  and coalesce(l.qualification_dispatch_started_at,l.updated_at)+private.qualified_dispatch_wait(l.id_empresa)<now()-interval '30 minutes'
  and (q.id is null or q.status='cancelled' or
    (q.status in ('pending','processing') and (q.scheduled_at<now()-interval '30 minutes' or q.last_error='qualification_review_pending')))))
and not exists(select 1 from public.crm_external_crm_send_logs a where a.lead_id=l.id and a.id_empresa=l.id_empresa and a.status='sent')
and not exists(select 1 from public.crm_lead_activities a where a.lead_id=l.id and a.tipo='crm_export' and a.metadata->>'event'='external_crm_sent')
and not exists(select 1 from public.crm_external_dispatch_queue a where a.crm_lead_id=l.id and a.id_empresa=l.id_empresa and a.status='sent')
and not exists(select 1 from public.crm_opportunities o where o.lead_id=l.id and o.id_empresa=l.id_empresa);
revoke all on private.unconfirmed_qualifications from public,anon,authenticated;

create function private.audit_qualified_delivery() returns void
language plpgsql security definer set search_path='' as $$
begin
  insert into private.qualified_delivery_issues(lead_id,company_id)
    select lead_id,company_id from private.unconfirmed_qualifications
    on conflict do nothing;
  delete from private.qualified_delivery_issues i where i.detected_at<statement_timestamp()
    and not exists(select 1 from private.unconfirmed_qualifications v where v.lead_id=i.lead_id and v.company_id=i.company_id);
end $$;

create function public.hub_qualification_inbox() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.crm_assert_super_admin();
  return (select coalesce(jsonb_agg(to_jsonb(v)-'last_error' order by v.occurred_at desc),'[]'::jsonb)
    from private.qualified_delivery_issues i join private.unconfirmed_qualifications v using(lead_id,company_id));
end $$;

create function public.hub_recover_qualification_silently(p_job uuid) returns void
language plpgsql security definer set search_path='' as $$
declare j public.crm_external_dispatch_queue;
begin
  perform public.crm_assert_super_admin();
  select * into j from public.crm_external_dispatch_queue where id=p_job and status='failed' for update;
  if not found then raise exception 'Envio indisponível'; end if;
  perform 1 from public.crm_leads where id=j.crm_lead_id and id_empresa=j.id_empresa for update;
  if not exists(select 1 from private.unconfirmed_qualifications where job_id=p_job and can_retry)
    or not private.qualification_v3_crm_ready(j.id_empresa,j.crm_lead_id)
    then raise exception 'Revise a qualificação e os envios anteriores antes de continuar'; end if;
  insert into private.qualified_silent_recoveries(dispatch_id,requested_by,previous_error,previous_attempts)
    values(j.id,auth.uid(),j.last_error,j.attempts);
  -- Keep attempts for the worker's duplicate check. Allow one more attempt only.
  update public.crm_external_dispatch_queue set status='pending',scheduled_at=now(),locked_at=null,
    processed_at=null,last_error=null,max_attempts=j.attempts+1,payload=j.payload-'qualificationFallback'
    where id=j.id;
end $$;

revoke execute on function private.guard_silent_qualification(),private.flag_failed_qualification(),
  private.audit_qualified_delivery(),public.hub_qualification_inbox(),public.hub_recover_qualification_silently(uuid)
  from public,anon,authenticated;
grant execute on function public.hub_qualification_inbox(),public.hub_recover_qualification_silently(uuid) to authenticated;
select cron.schedule('hub-qualified-delivery-audit','0 11 * * *','select private.audit_qualified_delivery()');
select private.audit_qualified_delivery();
