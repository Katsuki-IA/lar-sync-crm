CREATE OR REPLACE FUNCTION private.confirm_broker_handoff(p_execution text, p_company bigint, p_lead bigint, p_broker text, p_receipt jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a private.broker_handoff_attempts; l public.lead; hub public.crm_leads;
  card_id text;
  stage_id bigint; old_stage_name text; is_hub boolean;
begin
  select * into a from private.broker_handoff_attempts where service_execution_id=p_execution
    and company_id=p_company and lead_id=p_lead and broker_execution_id=p_broker for update;
  if not found or a.status<>'pending' or p_receipt->>'external_confirmed' is distinct from 'true'
    or nullif(btrim(p_receipt->>'external_id'),'') is null
    or coalesce(p_receipt->>'provider','') not in ('cv_crm','rd_crm','c2s','kommo','loft','katsuki_crm','facilita','maestro','climbe')
  then raise exception 'broker_handoff: missing or invalid current CRM receipt'; end if;
  select * into l from public.lead where id=p_lead and id_empresa=p_company for update;
  if not found then raise exception 'broker_handoff: local lead missing'; end if;
  select lower(btrim(default_crm))='hub' into is_hub from public.credentials where id_empresa=p_company limit 1;
  -- Resolve n8n's local fallback only against this attempt's successful dispatch.
  if p_receipt->>'provider' = 'climbe' then
    if is_hub is not true then raise exception 'broker_handoff: Climbe requires Hub'; end if;
    select min(t.external_id::text) into card_id
    from public.crm_external_crm_send_logs t
    where t.id_empresa=p_company and t.lead_id::text=l.id_crm
      and t.provider='climbe' and t.status='sent' and t.created_at>=a.created_at
    having count(distinct t.external_id)=1;
    if card_id is null or card_id !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       or (p_receipt->>'external_id') not in (card_id,'hub:'||l.id_crm) then
      raise exception 'broker_handoff: missing or mismatched Climbe dispatch; verify before retrying';
    end if;
    p_receipt:=p_receipt||jsonb_build_object('external_id',card_id,
      'external_id_source','crm_external_crm_send_logs','hub_lead_id',l.id_crm);
  end if;
  if coalesce(is_hub,false) then
    select * into hub from public.crm_leads where id_empresa=p_company and id::text=l.id_crm for update;
    if not found then raise exception 'broker_handoff: Hub lead missing; CRM already received, do not resend'; end if;
    select s.id into stage_id from public.crm_stages s where s.id_empresa=p_company
      and s.module='ia' and s.nome='Enviado ao CRM' and coalesce(s.ativo,true)
      order by (s.id_funnel=(select id_funnel from public.crm_stages where id=hub.crm_stage_id)) desc nulls last,s.id limit 1;
    if stage_id is null then raise exception 'broker_handoff: Hub sent stage missing; CRM already received, do not resend'; end if;
    if hub.crm_stage_id is distinct from stage_id then
      select nome into old_stage_name from public.crm_stages where id=hub.crm_stage_id;
      update public.crm_leads set crm_stage_id=stage_id,updated_at=now() where id=hub.id and id_empresa=p_company;
      insert into public.crm_lead_activities(lead_id,tipo,descricao,metadata)
      values(hub.id,'stage_change','De '||coalesce(old_stage_name,'Sem estágio')||' para Enviado ao CRM',
        jsonb_build_object('source','n8n','event','broker_handoff_confirmed','provider',p_receipt->>'provider',
          'service_execution_id',p_execution,'broker_execution_id',p_broker,'old_stage_id',hub.crm_stage_id,'new_stage_id',stage_id));
    end if;
  end if;
  update public.lead set status='Enviado CRM' where id=p_lead and id_empresa=p_company;
  update private.broker_handoff_attempts set status='confirmed',receipt=p_receipt,confirmed_at=now()
    where service_execution_id=p_execution and company_id=p_company and lead_id=p_lead;
  return jsonb_build_object('broker_handoff_confirmed',true,'service_execution_id',p_execution,
    'lead_id',p_lead,'company_id',p_company,'provider',p_receipt->>'provider','external_id',p_receipt->>'external_id');
end $function$;