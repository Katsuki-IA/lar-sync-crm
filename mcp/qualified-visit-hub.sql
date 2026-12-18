-- Final WhatsApp gate only. A visit in this qualification cycle takes priority,
-- even if the appointment took place during the configured wait.
with checked as materialized (
  select a.id,
    coalesce(l.qualificado=1 and l.qualification_dispatch_started_at+private.qualified_dispatch_wait(l.id_empresa)<=now()
      and s.send_when_qualified=true and e.id_group=a.group_id
      and private.qualification_v3_crm_ready(a.id_empresa,a.crm_lead_id),false) eligible,
    exists (
      select 1 from public.agendamento v
      join public.lead op on op.id=v.id_lead and op.id_empresa=v.id_empresa
      where v.id_empresa = a.id_empresa and v.deleted_at is null
        and v.day >= (l.qualification_dispatch_started_at at time zone 'America/Sao_Paulo')::date
        and (op.id=l.lead_id or (l.lead_id is null and
          public.crm_find_lead_by_phone_alias(a.id_empresa,op.numero)=l.id))
    ) has_visit
  from private.qualified_whatsapp_alerts a
  join public.crm_leads l on l.id=a.crm_lead_id and l.id_empresa=a.id_empresa
  left join public.crm_lead_dispatch_settings s on s.id_empresa=a.id_empresa
  left join public.empresa_dados e on e.id=a.id_empresa
  where a.id=$1::uuid and a.lock_token=$2::uuid and a.status='processing' for update of a
), released as (
  update private.qualified_whatsapp_alerts a
  set status=case when c.eligible then 'skipped' else 'pending' end,
      processed_at=case when c.eligible then now() end,
      locked_at=null,lock_token=null,
      last_error=case when c.eligible then 'visit_scheduled'
        else 'Contexto alterado durante resumo; revalidar antes do envio' end
  from checked c where a.id=c.id and (not c.eligible or c.has_visit) returning a.id
)
select id, true as allow_alert from checked where eligible and not has_visit;
