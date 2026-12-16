create or replace function private.hub_dispatch_internal_crm(p_company_id bigint,p_lead_id bigint,p_kind text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg private.hub_internal_crm_settings;l public.crm_leads;dest jsonb;state text;stage_name text;op public.crm_opportunities;created boolean;
begin
 perform pg_advisory_xact_lock(hashtextextended('hub-commercial:'||p_company_id,0));
 select * into cfg from private.hub_internal_crm_settings where id_empresa=p_company_id;
 if not coalesce(cfg.enabled,false) then return jsonb_build_object('handled',false);end if;
 -- This RPC and its public invoker wrapper are executable only by service_role.
 -- Interactive-user authorization remains in hub_sales_module_enabled, unchanged.
 -- Server dispatch must still require an explicitly enabled company CRM.
 if not exists (
   select 1 from public.hub_company_modules
   where id_empresa=p_company_id and crm is true
 ) then raise exception 'CRM desativado';end if;
 if not exists(select 1 from public.empresa_dados where id=p_company_id and default_crm in ('katsuki','katsuki_crm')) then raise exception 'Destino externo alterado: revise a configuração interna';end if;
 select * into l from public.crm_leads where id=p_lead_id and id_empresa=p_company_id for update;
 if not found then raise exception 'Lead indisponível';end if;
 select nome into stage_name from public.crm_stages where id=l.crm_stage_id and id_empresa=p_company_id and module='ia';
 state:=case
  when lower(coalesce(stage_name,''))='bloqueio envio' or p_kind in ('blocked_send','blocked','meta_blocked','bloqueio_envio') then 'blocked_send'
  when p_kind='without_whatsapp' then 'without_whatsapp'
  when stage_name='Perdido' or p_kind in ('lost','perdido') then 'lost'
  when stage_name='Visita Agendada' then 'visit'
  when l.qualificado=1 or exists(select 1 from public.crm_lead_tags lt join public.crm_tags t on t.id=lt.tag_id where lt.lead_id=l.id and t.id_empresa=p_company_id and lower(trim(t.nome))='qualificado') then 'qualified'
  else 'unqualified' end;
 dest:=coalesce(cfg.destinations->state,cfg.destinations->'unqualified');
 if not exists(select 1 from public.crm_stages s join public.crm_funnels f on f.id=s.id_funnel where s.id=(dest->>'stage_id')::bigint and f.id=(dest->>'funnel_id')::bigint and s.id_empresa=p_company_id and f.id_empresa=p_company_id and s.module='crm' and f.module='crm' and s.ativo and f.ativo) then raise exception 'Destino interno inválido. Nenhum envio externo foi realizado';end if;
 insert into public.crm_opportunities(id_empresa,lead_id,funnel_id,stage_id,title,request_id,creation_origin,created_by)
 values(p_company_id,l.id,(dest->>'funnel_id')::bigint,(dest->>'stage_id')::bigint,left(l.nome,200),gen_random_uuid(),'queue',null)
 on conflict(id_empresa,lead_id,funnel_id) do nothing returning * into op;
 created:=found;
 if created then
  insert into public.crm_opportunity_events(opportunity_id,id_empresa,actor_id,kind,to_stage_id) values(op.id,p_company_id,null,'created',op.stage_id);
 else
  select * into strict op from public.crm_opportunities
  where id_empresa=p_company_id and lead_id=l.id and funnel_id=(dest->>'funnel_id')::bigint
  for update;

  -- Bookings and explicit loss are independent. Repeated dispatches are no-ops.
  -- A loss destination shared with intake is not a loss column.
  if p_kind='visit' and state='visit' and cfg.destinations->'visit' is not null and exists (
    select 1 from public.crm_stages src
    join public.crm_stages dst on dst.id_empresa=src.id_empresa and dst.id_funnel=src.id_funnel
    where src.id_empresa=p_company_id and src.id_funnel=op.funnel_id
      and src.id=op.stage_id and dst.id=(dest->>'stage_id')::bigint
      and src.module='crm' and src.ativo and src.ordem < dst.ordem
      and lower(trim(src.nome)) not in ('perdido','fechamento','visita realizada')
      -- Some companies map lost leads to the standard intake stage.
      and (src.id is distinct from (cfg.destinations#>>'{lost,stage_id}')::bigint
           or src.id in ((cfg.destinations#>>'{unqualified,stage_id}')::bigint,
                         (cfg.destinations#>>'{qualified,stage_id}')::bigint))
  ) or (
    state='lost' and p_kind in ('lost','perdido') and stage_name='Perdido'
    and cfg.destinations->'lost' is not null
    and dest is distinct from cfg.destinations->'unqualified'
    and dest is distinct from cfg.destinations->'qualified'
    and op.stage_id <> (dest->>'stage_id')::bigint
    and exists (
      select 1 from public.crm_stages src
      where src.id=op.stage_id and src.id_empresa=p_company_id
        and src.id_funnel=op.funnel_id and src.module='crm' and src.ativo
        and lower(trim(src.nome)) !~ '^(fechamento|fechad[oa]|ganh[oa]|vendid[oa]|venda (realizada|concluída)|contrato assinado|perdid[oa])($|[[:space:]-])'
    )
  ) then
    update public.crm_opportunities
    set stage_id=(dest->>'stage_id')::bigint, version=version+1, updated_at=now()
    where id=op.id and id_empresa=p_company_id;

    insert into public.crm_opportunity_events
      (opportunity_id,id_empresa,actor_id,kind,from_stage_id,to_stage_id)
    values (op.id,p_company_id,null,'stage_changed',op.stage_id,(dest->>'stage_id')::bigint);
  end if;
 end if;
 delete from private.hub_queue_intake where lead_id=l.id and id_empresa=p_company_id;
 return jsonb_build_object('handled',true,'ok',true,'provider','katsuki_internal','opportunity_id',op.id,'created',created,'situation',state);
end $$;
revoke all on function private.hub_dispatch_internal_crm(bigint,bigint,text) from public,anon,authenticated;
grant execute on function private.hub_dispatch_internal_crm(bigint,bigint,text) to service_role;
