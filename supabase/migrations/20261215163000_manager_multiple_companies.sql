-- Primary company stays on crm_users. Secondary access is never inferred from matching names.
create or replace function private.crm_can_access_empresa(p_id_empresa bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_users u
    where u.auth_user_id = (select auth.uid()) and u.active is true
      and (u.role = 'super_admin' or u.id_empresa = p_id_empresa or (
        u.role in ('analyst','manager') and exists (
          select 1 from public.crm_user_company_access a
          where a.crm_user_id = u.id and a.id_empresa = p_id_empresa
        )
      ))
  )
$$;

-- Only the server acting for an authenticated super admin can replace a profile and its grants.
-- The server validates auth data first. The role and grants change in one transaction.
create or replace function public.hub_update_user_scope(
  p_actor uuid, p_target uuid, p_name text, p_email text, p_role text, p_primary bigint, p_companies bigint[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  ids bigint[];
begin
  select id into actor from public.crm_users
    where auth_user_id = p_actor and active and role = 'super_admin' for share;
  if actor is null then raise exception 'Sem permissão' using errcode='42501'; end if;
  perform 1 from public.crm_users where id = p_target for update;
  if not found then raise exception 'Usuário não encontrado'; end if;
  if p_role not in ('manager','agent','analyst','super_admin')
    or (p_role in ('manager','agent')) <> (p_primary is not null)
    then raise exception 'Perfil ou empresa inválida'; end if;
  select array_agg(distinct id) into ids from unnest(p_companies) id
    where id is distinct from p_primary and p_role in ('manager','analyst');
  if p_role='analyst' and ids is null then raise exception 'Selecione uma empresa'; end if;
  if exists(select 1 from unnest(ids) x where not exists (
      select 1 from public.empresa_dados e where e.id=x
  )) then raise exception 'Empresa inválida'; end if;
  update public.crm_users set nome=p_name,email=p_email,role=p_role,id_empresa=p_primary
    where id=p_target;
  delete from public.crm_user_company_access where crm_user_id=p_target;
  insert into public.crm_user_company_access(crm_user_id,id_empresa,created_by)
    select p_target,x,actor from unnest(ids) x;
end $$;
revoke all on function public.hub_update_user_scope(uuid,uuid,text,text,text,bigint,bigint[]) from public,anon,authenticated;
grant execute on function public.hub_update_user_scope(uuid,uuid,text,text,text,bigint,bigint[]) to service_role;

-- Preserve deployed business logic, ownership and grants. Abort on drift or ambiguity.
do $migration$
declare
  r record;
  body text;
begin
  for r in select * from (values
    ('crm_can_manage_empresa', 'p_id_empresa = public.crm_current_empresa_id()', 'private.crm_can_access_empresa(p_id_empresa)'),
    ('crm_can_access_lead', 'l.id_empresa = public.crm_current_empresa_id()', '(l.id_empresa = public.crm_current_empresa_id() or public.crm_can_manage_empresa(l.id_empresa))'),
    ('crm_whatsapp_conversation_messages', 'v_user_empresa is distinct from v_lead.id_empresa', '(v_user_empresa is distinct from v_lead.id_empresa and not public.crm_can_manage_empresa(v_lead.id_empresa))'),
    ('crm_whatsapp_conversation_messages_v2', 'v_user_empresa is distinct from v_lead.id_empresa', '(v_user_empresa is distinct from v_lead.id_empresa and not public.crm_can_manage_empresa(v_lead.id_empresa))'),
    ('crm_whatsapp_set_conversation_attendance', 'v_user_empresa is distinct from v_lead.id_empresa', '(v_user_empresa is distinct from v_lead.id_empresa and not public.crm_can_manage_empresa(v_lead.id_empresa))'),
    ('crm_whatsapp_conversation_windows', 'v_user_empresa is distinct from p_id_empresa', '(v_user_empresa is distinct from p_id_empresa and not public.crm_can_manage_empresa(p_id_empresa))'),
    ('crm_whatsapp_list_conversations', 'v_user_empresa is distinct from p_id_empresa', '(v_user_empresa is distinct from p_id_empresa and not public.crm_can_manage_empresa(p_id_empresa))'),
    ('crm_whatsapp_list_conversations_v2', 'v_user_empresa is distinct from p_id_empresa', '(v_user_empresa is distinct from p_id_empresa and not public.crm_can_manage_empresa(p_id_empresa))'),
    ('crm_pause_ai_attendance', 'v_actor.id_empresa is distinct from v_lead.id_empresa', '(v_actor.id_empresa is distinct from v_lead.id_empresa and not public.crm_can_manage_empresa(v_lead.id_empresa))'),
    ('hub_admin_admin_actor', 'actor.id_empresa is distinct from company_id', '(actor.id_empresa is distinct from company_id and not public.crm_can_manage_empresa(company_id))'),
    ('hub_save_task_native', 'actor.id_empresa is distinct from p_company_id', '(actor.id_empresa is distinct from p_company_id and not public.crm_can_manage_empresa(p_company_id))'),
    ('hub_save_task_v2_native', 'actor.id_empresa is distinct from p_company_id', '(actor.id_empresa is distinct from p_company_id and not public.crm_can_manage_empresa(p_company_id))'),
    ('hub_pause_prospect_followups', 'actor.id_empresa is distinct from p_company', '(actor.id_empresa is distinct from p_company and not public.crm_can_manage_empresa(p_company))'),
    ('hub_prospect_followup_indicators', 'actor.id_empresa is distinct from p_company', '(actor.id_empresa is distinct from p_company and not public.crm_can_manage_empresa(p_company))'),
    ('rename_crm_lead', 'actor.id_empresa is distinct from p_company', '(actor.id_empresa is distinct from p_company and not public.crm_can_manage_empresa(p_company))'),
    ('crm_hub_conversation_messages', 'coalesce(v_user_company, -1) <> v_lead.id_empresa', 'coalesce(v_user_company, -1) <> v_lead.id_empresa and not public.crm_can_manage_empresa(v_lead.id_empresa)'),
    ('hub_sales_manager_native', 'u.id_empresa=company_id and u.role', '(u.id_empresa=company_id or public.crm_can_manage_empresa(company_id)) and u.role'),
    ('hub_opportunity_visible', 'u.id_empresa=p_company and (u.role', '(u.id_empresa=p_company or public.crm_can_manage_empresa(p_company)) and (u.role'),
    ('hub_task_visible', 'actor.id_empresa=company_id and actor.role in (''manager'',''gestor'')', '(actor.id_empresa=company_id or public.crm_can_manage_empresa(company_id)) and actor.role in (''manager'',''gestor'')'),
    ('hub_delivery_lookup', 'u.id_empresa=p_company or u.role=''super_admin''', 'u.id_empresa=p_company or u.role=''super_admin'' or (u.role=''manager'' and exists(select 1 from public.crm_user_company_access a where a.crm_user_id=u.id and a.id_empresa=p_company))'),
    ('kp_resume_followups_native', 'actor.id_empresa is distinct from p_company', '(actor.id_empresa is distinct from p_company and not public.crm_can_manage_empresa(p_company))')
  ) as changes(fn, previous, replacement)
  loop
    select pg_get_functiondef(p.oid) into strict body from pg_proc p
      where p.pronamespace in ('public'::regnamespace,'private'::regnamespace)
        and p.proname=r.fn and strpos(p.prosrc,r.previous)>0;
    if array_length(string_to_array(body,r.previous),1) <> 2 then
      raise exception 'Unexpected number of guards in %',r.fn;
    end if;
    execute replace(body,r.previous,r.replacement);
  end loop;
end $migration$;

-- A manager with an explicit secondary grant gets the same tenant policies as on the primary.
create policy manager_secondary_tasks on public.crm_lead_tasks for select to authenticated
  using (public.crm_current_role()='manager' and public.crm_can_manage_empresa(id_empresa));
create policy manager_secondary_projects on public.crm_empreendimento_atendimento for select to authenticated
  using (public.crm_current_role()='manager' and public.crm_can_manage_empresa(id_empresa));
create policy manager_secondary_classifications on public.crm_conversation_classifications for all to authenticated
  using (public.crm_current_role()='manager' and public.crm_can_manage_empresa(id_empresa))
  with check (public.crm_current_role()='manager' and public.crm_can_manage_empresa(id_empresa));
