-- Existing recoveries remain silent. Only an explicit choice can authorize a group.
alter table private.qualified_silent_recoveries add column requested_group text
  check (requested_group ~ '^[0-9-]+@g[.]us$');

create function private.qualified_recovery_group(p_company bigint,p_lead bigint)
returns text language sql stable set search_path='' as $$
  select btrim(e.id_group)
  from public.empresa_dados e join public.crm_leads l on l.id_empresa=e.id
  where e.id=p_company and l.id=p_lead and l.qualificado=1
    and btrim(e.id_group) ~ '^[0-9-]+@g[.]us$'
    and l.qualification_dispatch_started_at+private.qualified_dispatch_wait(e.id)<=now()
    and not exists(select 1 from private.qualified_whatsapp_alerts a
      where a.id_empresa=p_company and a.crm_lead_id=p_lead
        and a.status in ('pending','processing','sent','uncertain'))
$$;
revoke execute on function private.qualified_recovery_group(bigint,bigint) from public,anon,authenticated;

create or replace function private.guard_silent_qualification() returns trigger
language plpgsql security definer set search_path='' as $$
declare destination text;
begin
  select requested_group into destination from private.qualified_silent_recoveries
    where dispatch_id=new.dispatch_id;
  if not found then return new; end if;
  if destination is null or destination is distinct from
      private.qualified_recovery_group(new.id_empresa,new.crm_lead_id)
    then return null; end if;
  return new;
end $$;

-- Check the actual group again when the WhatsApp worker claims the alert.
do $migration$
declare
  src text:=pg_get_functiondef('private.claim_qualified_whatsapp_alerts(integer)'::regprocedure);
  anchor text:='    update private.qualified_whatsapp_alerts set status=''processing'',locked_at=now(),';
begin
  if strpos(src,anchor)=0 then raise exception 'Unexpected alert claim function'; end if;
  execute replace(src,anchor,$guard$    if exists(select 1 from private.qualified_silent_recoveries r
        where r.dispatch_id=v_alert.dispatch_id and r.requested_group is distinct from v_group) then
      update private.qualified_whatsapp_alerts set status='skipped',processed_at=now(),
        last_error='Destino da recuperação alterado' where id=v_alert.id;
      continue;
    end if;
$guard$||anchor);
end $migration$;

create function public.hub_recover_qualification_with_alert(p_job uuid)
returns void language plpgsql security definer set search_path='' as $$
declare destination text;
begin
  perform public.crm_assert_super_admin();
  -- The worker only sees the requeued job after the entire transaction commits.
  perform public.hub_recover_qualification_silently(p_job);
  select private.qualified_recovery_group(q.id_empresa,q.crm_lead_id) into destination
    from public.crm_external_dispatch_queue q where q.id=p_job;
  if destination is null then raise exception 'Grupo indisponível ou alerta já registrado'; end if;
  update private.qualified_silent_recoveries set requested_group=destination
    where dispatch_id=p_job and requested_by=auth.uid() and requested_group is null;
  if not found then raise exception 'Não foi possível registrar o aviso'; end if;
end $$;
revoke execute on function public.hub_recover_qualification_with_alert(uuid) from public,anon;
grant execute on function public.hub_recover_qualification_with_alert(uuid) to authenticated;

create or replace function public.hub_qualification_inbox() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.crm_assert_super_admin();
  return (select coalesce(jsonb_agg((to_jsonb(v)-'last_error')||jsonb_build_object(
    'can_alert',v.can_retry and private.qualified_recovery_group(v.company_id,v.lead_id) is not null,
    'review_hint',case
      when v.can_retry then null
      when l.qualificado is distinct from 1 then 'Confira se o lead ainda está qualificado.'
      when v.job_id is null then 'Confira no histórico e no CRM se houve outro envio.'
      when v.last_error='qualification_review_pending' then 'Confira na conversa o motivo da qualificação.'
      when v.last_error like 'C2S não confirmou%' then 'Lead já criado no C2S. Confira a distribuição antes de reenviar.'
      when v.last_error like 'Defina se o lead%' then 'Verifique se o interesse é venda ou locação.'
      when v.last_error like '%não existe no pipe%' then 'Confira o funil e a etapa configurados no CRM.'
      when exists(select 1 from public.crm_external_crm_send_logs a where a.id_empresa=v.company_id and a.lead_id=v.lead_id)
        then 'Já houve outra tentativa. Confira o histórico e pesquise o telefone no CRM para evitar duplicidade.'
      else 'Confira o histórico e pesquise o telefone no CRM antes de enviar.' end)
    order by v.occurred_at desc),'[]'::jsonb)
    from private.qualified_delivery_issues i join private.unconfirmed_qualifications v using(lead_id,company_id)
    join public.crm_leads l on l.id=v.lead_id and l.id_empresa=v.company_id);
end $$;
