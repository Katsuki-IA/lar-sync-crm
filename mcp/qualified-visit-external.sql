-- Runs only after CRM handling. Keep cv_status and the CRM receipt intact.
with suppressed as (
  update private.external_qualification_jobs j
  set status='cancelled',processed_at=now(),last_error='visit_scheduled',
      claim_token=null,locked_at=null
  where j.id=$1::uuid and j.claim_token=$2::uuid and j.status='processing'
    and exists (
      select 1 from public.agendamento v
      where v.id_empresa = j.id_empresa and v.deleted_at is null
        and v.day >= (j.qualified_since at time zone 'America/Sao_Paulo')::date
        and v.id_lead=j.lead_id
    )
  returning j.id
), checked as materialized (
  select case when not exists (select 1 from suppressed)
    then private.external_qualification_context($1::uuid,$2::uuid) end as context
)
select context, true as allow_alert from checked where context is not null;
