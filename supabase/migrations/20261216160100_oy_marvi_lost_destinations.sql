-- Only change the two confirmed intake mappings. Leave other installations untouched.
do $$
declare
  target record;
  cfg private.hub_internal_crm_settings;
  loss public.crm_stages;
  actor uuid;
begin
  for target in select * from (values
    (28,'Oy Empreendimentos',17,159),
    (33,'Marvi',19,169)
  ) as targets(company_id,company_name,funnel_id,intake_id)
  loop
    if not exists(select 1 from public.empresa_dados where id=target.company_id
      and nome=target.company_name and default_crm in ('katsuki','katsuki_crm')) then continue; end if;
    perform pg_advisory_xact_lock(hashtextextended('hub-commercial:'||target.company_id,0));
    select * into strict cfg from private.hub_internal_crm_settings
      where id_empresa=target.company_id and enabled for update;
    if cfg.destinations->'lost' is distinct from jsonb_build_object(
      'funnel_id',target.funnel_id,'stage_id',target.intake_id) then continue; end if;
    if not exists(select 1 from public.crm_funnels where id=target.funnel_id
      and id_empresa=target.company_id and module='crm' and ativo) then
      raise exception 'Funil comercial indisponível para %',target.company_name;
    end if;
    select id into strict actor from public.crm_users where id_empresa=target.company_id and role='ai_agent';
    select * into loss from public.crm_stages where id_empresa=target.company_id
      and id_funnel=target.funnel_id and module='crm' and lower(trim(nome))='perdido'
      order by ativo desc, id limit 1;
    if not found and target.company_id=33 then
      insert into public.crm_stages(id_empresa,id_funnel,nome,module,cor,ordem,ativo)
      select target.company_id,target.funnel_id,'Perdido','crm','#ef4444',coalesce(max(ordem),0)+1,true
      from public.crm_stages where id_empresa=target.company_id and id_funnel=target.funnel_id
      returning * into loss;
      insert into private.hub_configuration_audit(id_empresa,actor_id,kind,record_id,after_data)
        values(target.company_id,actor,'crm_stage',loss.id,to_jsonb(loss)||'{"source":"migration_oy_marvi_lost_destinations"}'::jsonb);
    end if;
    if loss.ativo is not true then raise exception 'Etapa Perdido indisponível para %',target.company_name; end if;
    update private.hub_internal_crm_settings
      set destinations=jsonb_set(destinations,'{lost,stage_id}',to_jsonb(loss.id)),revision=revision+1
      where id_empresa=target.company_id;
    insert into private.hub_configuration_audit(id_empresa,actor_id,kind,record_id,before_data,after_data)
      select target.company_id,actor,'crm_destination',target.company_id,to_jsonb(cfg),
        to_jsonb(m)||'{"source":"migration_oy_marvi_lost_destinations"}'::jsonb
      from private.hub_internal_crm_settings m where m.id_empresa=target.company_id;
  end loop;
end $$;
