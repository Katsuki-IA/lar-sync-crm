CREATE OR REPLACE FUNCTION public.crm_whatsapp_conversation_messages_v2(p_lead_id bigint, p_before_id bigint DEFAULT NULL::bigint, p_limit integer DEFAULT 50)
 RETURNS TABLE(id bigint, numero text, type text, message jsonb, "time" text, created_at timestamp with time zone, direction text, source text, transport_message_id text, delivery_status text, error_code text, error_message text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_lead public.lead%rowtype;
  v_identity public.wa_contact_identities%rowtype;
  v_role text := public.crm_current_role();
  v_user_empresa bigint := public.crm_current_empresa_id();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_lead_phone text;
  v_identity_phone text;
  v_phone text;
  v_lead_legacy_key text;
  v_identity_legacy_key text;
  v_company_id text;
begin
  if v_role = 'agent' and p_lead_id not in (select private.hub_agent_operational_lead_ids()) then
    raise exception using errcode='42501', message='Conversa não atribuída a este corretor';
  end if;
  select * into v_lead
  from public.lead l
  where l.id = p_lead_id;

  if not found then
    return;
  end if;

  if v_role is null or (v_role <> 'super_admin' and v_user_empresa is distinct from v_lead.id_empresa) then
    raise exception using errcode = '42501', message = 'Sem permissao para acessar esta conversa';
  end if;

  if v_lead.wa_identity_id is not null then
    select * into v_identity
    from public.wa_contact_identities i
    where i.id = v_lead.wa_identity_id
      and i.id_empresa = v_lead.id_empresa;
  end if;

  v_lead_phone := nullif(
    pg_catalog.regexp_replace(coalesce(v_lead.numero, ''), '[^0-9]', '', 'g'),
    ''
  );
  v_identity_phone := nullif(
    pg_catalog.regexp_replace(coalesce(v_identity.telefone, ''), '[^0-9]', '', 'g'),
    ''
  );
  v_phone := coalesce(v_lead_phone, v_identity_phone);
  v_lead_legacy_key := nullif(
    pg_catalog.regexp_replace(coalesce(v_lead.legacy_conversation_key, ''), '[^0-9]', '', 'g'),
    ''
  );
  v_identity_legacy_key := nullif(
    pg_catalog.regexp_replace(coalesce(v_identity.legacy_conversation_key, ''), '[^0-9]', '', 'g'),
    ''
  );
  v_company_id := v_lead.id_empresa::text;

  return query
  select
    chat.id::bigint,
    chat.numero::text,
    chat.type::text,
    chat.message,
    chat.time::text,
    chat.created_at,
    transport.direction::text,
    transport.source::text,
    transport.message_id::text,
    transport.status_current::text,
    transport.error_code::text,
    transport.error_message::text
  from (
    select chat.*
  from public.n8n_chat_conversas chat
  where (p_before_id is null or chat.id < p_before_id)
    and (
      (
        chat.id_empresa = v_lead.id_empresa
        and (
          (v_lead.wa_identity_id is not null and chat.wa_identity_id = v_lead.wa_identity_id)
          or (nullif(v_lead.conversation_key, '') is not null and chat.conversation_key = v_lead.conversation_key)
          or (nullif(v_identity.conversation_key, '') is not null and chat.conversation_key = v_identity.conversation_key)
          or (nullif(v_lead.legacy_conversation_key, '') is not null and chat.legacy_conversation_key = v_lead.legacy_conversation_key)
          or (nullif(v_identity.legacy_conversation_key, '') is not null and chat.legacy_conversation_key = v_identity.legacy_conversation_key)
          or (
            v_lead_phone is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g')
              in (v_lead_phone, v_lead_phone || v_company_id)
          )
          or (
            v_identity_phone is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g')
              in (v_identity_phone, v_identity_phone || v_company_id)
          )
        )
      )
      or (
        chat.id_empresa is null
        and (
          (v_lead.wa_identity_id is not null and chat.wa_identity_id = v_lead.wa_identity_id)
          or (nullif(v_lead.conversation_key, '') is not null and chat.conversation_key = v_lead.conversation_key)
          or (nullif(v_identity.conversation_key, '') is not null and chat.conversation_key = v_identity.conversation_key)
          or (nullif(v_lead.legacy_conversation_key, '') is not null and chat.legacy_conversation_key = v_lead.legacy_conversation_key)
          or (nullif(v_identity.legacy_conversation_key, '') is not null and chat.legacy_conversation_key = v_identity.legacy_conversation_key)
          or (
            v_lead_legacy_key is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g') = v_lead_legacy_key
          )
          or (
            v_identity_legacy_key is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g') = v_identity_legacy_key
          )
          or (
            v_lead_phone is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g') = v_lead_phone || v_company_id
          )
          or (
            v_identity_phone is not null
            and pg_catalog.regexp_replace(coalesce(chat.numero, ''), '[^0-9]', '', 'g') = v_identity_phone || v_company_id
          )
        )
      )
    )
    -- Sort the matching conversation, avoiding a reverse scan of unrelated messages.
    order by (chat.id + 0) desc limit v_limit
  ) chat
  left join lateral (
    select
      m.direction,
      coalesce(nullif(m.raw ->> 'source', ''), 'whatsapp') as source,
      m.message_id,
      m.status_current,
      m.error_code,
      m.error_message
    from public.wa_messages m
    where chat.type = 'ai' and m.direction = 'outbound'
      and m.tenant_id = v_lead.id_empresa
      and (
        m.id = chat.wa_message_id
        or (
          chat.wa_message_id is null
          and m.sent_at between coalesce(chat.time,chat.created_at) - interval '5 seconds'
                            and coalesce(chat.time,chat.created_at) + interval '5 seconds'
          and m.raw ->> 'source' = 'hub_human'
          and (
            (v_lead.wa_identity_id is not null and m.wa_identity_id = v_lead.wa_identity_id)
            or (nullif(v_lead.conversation_key, '') is not null and m.conversation_key = v_lead.conversation_key)
          )
          and m.text_body = case
            when pg_catalog.jsonb_typeof(chat.message) = 'string' then chat.message #>> '{}'
            else coalesce(chat.message ->> 'content', chat.message ->> 'text', chat.message ->> 'message')
          end
          and pg_catalog.abs(
            extract(epoch from (m.sent_at - coalesce(chat.time, chat.created_at)))
          ) <= 5
        )
      )
    order by
      case when m.id = chat.wa_message_id then 0 else 1 end,
      pg_catalog.abs(extract(epoch from (m.sent_at - coalesce(chat.time, chat.created_at)))) nulls last,
      m.created_at desc
    limit 1
  ) transport on chat.type = 'ai'
  order by chat.id desc
  limit v_limit;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.crm_whatsapp_conversation_windows(p_id_empresa bigint, p_lead_ids bigint[] DEFAULT NULL::bigint[])
 RETURNS TABLE(lead_id bigint, last_inbound_at timestamp with time zone, window_expires_at timestamp with time zone, window_open boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text := public.crm_current_role();
  v_user_empresa bigint := public.crm_current_empresa_id();
  v_jwt_role text := coalesce(auth.jwt() ->> 'role', '');
begin
  if p_id_empresa is null then
    raise exception using errcode = '22023', message = 'id_empresa obrigatorio';
  end if;

  if v_jwt_role <> 'service_role'
     and (v_role is null or (v_role <> 'super_admin' and v_user_empresa is distinct from p_id_empresa)) then
    raise exception using errcode = '42501', message = 'Sem permissao para consultar a janela destas conversas';
  end if;

  -- Bulk reports benefit from a single grouped scan.
  if p_lead_ids is null or cardinality(p_lead_ids)>100 then
  return query
  with
  selected_leads as materialized (
    select
      l.id,
      l.id_empresa,
      l.wa_identity_id,
      nullif(pg_catalog.btrim(l.conversation_key), '') as conversation_key,
      nullif(pg_catalog.btrim(l.legacy_conversation_key), '') as legacy_conversation_key,
      nullif(pg_catalog.btrim(l.wa_user_id), '') as wa_user_id,
      nullif(
        pg_catalog.regexp_replace(coalesce(l.numero, ''), '[^0-9]', '', 'g'),
        ''
      ) as phone
    from public.lead l
    where l.id_empresa = p_id_empresa
      and (v_jwt_role = 'service_role' or v_role <> 'agent' or l.id in (select private.hub_agent_operational_lead_ids()))
      and (p_lead_ids is null or l.id = any(p_lead_ids))
  ),
  inbound_messages as materialized (
    select
      coalesce(c.time, c.created_at) as inbound_at,
      c.wa_identity_id,
      nullif(pg_catalog.btrim(c.conversation_key), '') as conversation_key,
      nullif(pg_catalog.btrim(c.legacy_conversation_key), '') as legacy_conversation_key,
      nullif(pg_catalog.btrim(c.wa_user_id), '') as wa_user_id,
      nullif(
        pg_catalog.regexp_replace(
          coalesce(c.telefone, c.numero, ''),
          '[^0-9]',
          '',
          'g'
        ),
        ''
      ) as phone
    from public.n8n_chat_conversas c
    where c.type = 'human'
      and (c.id_empresa = p_id_empresa or c.id_empresa is null)
  ),
  lead_keys as (
    select id as lead_id, 'identity'::text as key_type, wa_identity_id::text as key_value
    from selected_leads
    where wa_identity_id is not null
    union all
    select id, 'conversation', conversation_key from selected_leads where conversation_key is not null
    union all
    select id, 'legacy', legacy_conversation_key from selected_leads where legacy_conversation_key is not null
    union all
    select id, 'user', wa_user_id from selected_leads where wa_user_id is not null
    union all
    select id, 'phone', phone from selected_leads where phone is not null
    union all
    select id, 'phone', phone || id_empresa::text from selected_leads where phone is not null
  ),
  message_keys as (
    select inbound_at, 'identity'::text as key_type, wa_identity_id::text as key_value
    from inbound_messages
    where wa_identity_id is not null
    union all
    select inbound_at, 'conversation', conversation_key from inbound_messages where conversation_key is not null
    union all
    select inbound_at, 'legacy', legacy_conversation_key from inbound_messages where legacy_conversation_key is not null
    union all
    select inbound_at, 'user', wa_user_id from inbound_messages where wa_user_id is not null
    union all
    select inbound_at, 'phone', phone from inbound_messages where phone is not null
  ),
  latest_inbound as (
    select
      lk.lead_id,
      max(mk.inbound_at) as last_inbound_at
    from lead_keys lk
    join message_keys mk
      on mk.key_type = lk.key_type
     and mk.key_value = lk.key_value
    group by lk.lead_id
  )
  select
    l.id,
    inbound.last_inbound_at,
    inbound.last_inbound_at + interval '24 hours',
    coalesce(
      inbound.last_inbound_at > pg_catalog.now() - interval '24 hours',
      false
    )
  from selected_leads l
  left join latest_inbound inbound
    on inbound.lead_id = l.id;

    return;
  end if;
  return query
  with
  selected_leads as materialized (
    select
      l.id,
      l.id_empresa,
      l.wa_identity_id,
      nullif(pg_catalog.btrim(l.conversation_key), '') as conversation_key,
      nullif(pg_catalog.btrim(l.legacy_conversation_key), '') as legacy_conversation_key,
      nullif(pg_catalog.btrim(l.wa_user_id), '') as wa_user_id,
      nullif(
        pg_catalog.regexp_replace(coalesce(l.numero, ''), '[^0-9]', '', 'g'),
        ''
      ) as phone
    from public.lead l
    where l.id_empresa = p_id_empresa
      and (v_jwt_role = 'service_role' or v_role <> 'agent' or l.id in (select private.hub_agent_operational_lead_ids()))
      and (p_lead_ids is null or l.id = any(p_lead_ids))
  )
  select l.id,x.last_at,x.last_at + interval '24 hours',
         coalesce(x.last_at > pg_catalog.now()-interval '24 hours',false)
  from selected_leads l
  cross join lateral (
    select max(matches.ts) as last_at from (
      select max(coalesce(c.time,c.created_at)) as ts
      from public.n8n_chat_conversas c
      where c.type='human' and (c.id_empresa=p_id_empresa or c.id_empresa is null)
        and l.wa_identity_id is not null and c.wa_identity_id is not null
        and c.wa_identity_id = l.wa_identity_id
      union all
      select max(coalesce(c.time,c.created_at)) as ts
      from public.n8n_chat_conversas c
      where c.type='human' and (c.id_empresa=p_id_empresa or c.id_empresa is null)
        and l.conversation_key is not null and c.conversation_key is not null
        and btrim(c.conversation_key) = l.conversation_key
      union all
      select max(coalesce(c.time,c.created_at)) as ts
      from public.n8n_chat_conversas c
      where c.type='human' and (c.id_empresa=p_id_empresa or c.id_empresa is null)
        and l.legacy_conversation_key is not null and c.legacy_conversation_key is not null
        and btrim(c.legacy_conversation_key) = l.legacy_conversation_key
      union all
      select max(coalesce(c.time,c.created_at)) as ts
      from public.n8n_chat_conversas c
      where c.type='human' and (c.id_empresa=p_id_empresa or c.id_empresa is null)
        and l.wa_user_id is not null and c.wa_user_id is not null
        and btrim(c.wa_user_id) = l.wa_user_id
      union all
      select max(coalesce(c.time,c.created_at)) as ts
      from public.n8n_chat_conversas c
      where c.type='human' and (c.id_empresa=p_id_empresa or c.id_empresa is null)
        and l.phone is not null
        and regexp_replace(coalesce(c.telefone,c.numero,''),'[^0-9]','','g') in (l.phone,l.phone || l.id_empresa::text)
    ) matches
  ) x;
end;
$function$;

CREATE OR REPLACE FUNCTION public.crm_whatsapp_list_conversations_v2(p_id_empresa bigint, p_search text DEFAULT NULL::text, p_only_human boolean DEFAULT false, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_id_empreendimento bigint DEFAULT NULL::bigint)
 RETURNS TABLE(lead_id bigint, id_empresa bigint, wa_identity_id uuid, conversation_key text, legacy_conversation_key text, nome text, telefone text, wa_user_id text, wa_username text, display_name text, last_message text, last_message_at timestamp with time zone, atendimento_humano boolean, atendimento_humano_desde timestamp with time zone, assigned_to uuid, assigned_name text, assigned_at timestamp with time zone, status text, id_crm text, total_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text := public.crm_current_role();
  v_user_empresa bigint := public.crm_current_empresa_id();
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_search text := nullif(pg_catalog.btrim(coalesce(p_search, '')), '');
begin
  if p_id_empresa is null then
    raise exception using errcode = '22023', message = 'id_empresa obrigatorio';
  end if;

  if v_role is null or (v_role <> 'super_admin' and v_user_empresa is distinct from p_id_empresa) then
    raise exception using errcode = '42501', message = 'Sem permissao para acessar as conversas desta empresa';
  end if;

  return query
  with ranked as (
    select
      l.id,l.empreendimento_em_foco_id,l.id_empreendimento,l.updated_at,l.created_at,
      i.username as identity_username,
      i.display_name as identity_display_name,
      i.last_seen_at as identity_last_seen_at,
      row_number() over (
        partition by coalesce(
          l.wa_identity_id::text,
          nullif(l.conversation_key, ''),
          nullif(l.legacy_conversation_key, ''),
          nullif(pg_catalog.regexp_replace(coalesce(l.numero, ''), '[^0-9]', '', 'g'), ''),
          'lead:' || l.id::text
        )
        order by coalesce(l.updated_at, l.created_at) desc nulls last, l.id desc
      ) as conversation_rank
    from public.lead l
    left join public.wa_contact_identities i
      on i.id = l.wa_identity_id
     and i.id_empresa = l.id_empresa
    where l.id_empresa = p_id_empresa
      and not exists (
        select 1 from private.kp_contacts prospect
        where prospect.id_empresa = l.id_empresa
          and prospect.legacy_lead_id = l.id
          and prospect.id_empresa in (35,36)
          and prospect.first_sent_at is null
          and prospect.last_reply_at is null
          and not coalesce(l.atendimento_humano,false)
          and l.wa_conversation_assigned_to is null
      )
      and (v_role <> 'agent' or l.id in (select private.hub_agent_operational_lead_ids()))
      and (not coalesce(p_only_human, false) or coalesce(l.atendimento_humano, false))
      and (
        v_search is null
        or coalesce(l.nome, '') ilike '%' || v_search || '%'
        or coalesce(l.numero, '') ilike '%' || v_search || '%'
        or coalesce(l.wa_user_id, '') ilike '%' || v_search || '%'
        or coalesce(l.wa_username, '') ilike '%' || v_search || '%'
        or coalesce(i.username, '') ilike '%' || v_search || '%'
        or coalesce(i.display_name, '') ilike '%' || v_search || '%'
      )
  ), conversations as (
    select r.*
    from ranked r
    where r.conversation_rank = 1
      and (p_id_empreendimento is null or (
        coalesce(r.empreendimento_em_foco_id, r.id_empreendimento) = p_id_empreendimento
        and exists (select 1 from public.empreendimento e
          where e.id = p_id_empreendimento and e.id_empresa = p_id_empresa)
      ))
  )
, page as materialized (
    select r.*, count(*) over () as total from conversations r
    order by greatest(coalesce(r.identity_last_seen_at,'-infinity'::timestamptz),
                      coalesce(r.updated_at,'-infinity'::timestamptz),
                      coalesce(r.created_at,'-infinity'::timestamptz)) desc,r.id desc
    limit v_limit offset v_offset
  )
  select
    c.id,
    c.id_empresa,
    c.wa_identity_id,
    c.conversation_key,
    c.legacy_conversation_key,
    coalesce(nullif(c.nome, ''), nullif(p.identity_display_name, ''), nullif(p.identity_username, ''), 'Contato WhatsApp')::text,
    nullif(c.numero, '')::text,
    c.wa_user_id,
    coalesce(nullif(c.wa_username, ''), nullif(p.identity_username, '')),
    p.identity_display_name,
    case
      when c.ult_message is not null and c.ult_message !~ '^[0-9]+([.][0-9]+)?$' then c.ult_message
      when c.last_mesage is not null and c.last_mesage !~ '^[0-9]+([.][0-9]+)?$' then c.last_mesage
      else null
    end,
    greatest(
      coalesce(p.identity_last_seen_at, '-infinity'::timestamptz),
      coalesce(c.updated_at, '-infinity'::timestamptz),
      coalesce(c.created_at, '-infinity'::timestamptz)
    ),
    coalesce(c.atendimento_humano, false),
    c.atendimento_humano_desde,
    c.wa_conversation_assigned_to,
    u.nome::text,
    c.wa_conversation_assigned_at,
    c.status,
    c.id_crm::text,
    p.total
  from page p join public.lead c on c.id=p.id
  left join public.crm_users u on u.id = c.wa_conversation_assigned_to
  order by
    greatest(
      coalesce(p.identity_last_seen_at, '-infinity'::timestamptz),
      coalesce(c.updated_at, '-infinity'::timestamptz),
      coalesce(c.created_at, '-infinity'::timestamptz)
    ) desc,
    c.id desc
  ;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.hub_list_contacts(p_company_id bigint, p_search text DEFAULT ''::text, p_funnel_id bigint DEFAULT NULL::bigint, p_stage_id bigint DEFAULT NULL::bigint, p_owner_id uuid DEFAULT NULL::uuid, p_development_id bigint DEFAULT NULL::bigint, p_tag_id bigint DEFAULT NULL::bigint, p_status text DEFAULT ''::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_page integer DEFAULT 0, p_size integer DEFAULT 25)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb; config jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.crm_users u
 where u.auth_user_id=auth.uid() and u.active is true
 and u.role in ('super_admin','manager','gestor','agent','corretor'))
 then raise exception 'Usuário indisponível' using errcode='42501'; end if;
 config:=public.hub_get_company_modules(p_company_id);
 if not coalesce((config->>'atendimento_ia')::boolean,false) and not coalesce((config->>'crm')::boolean,false)
 then raise exception 'Módulos desabilitados' using errcode='42501'; end if;
 if p_page is null or p_page<0 or p_page>1000000 or p_size is null or p_size not in (25,50,100) then
   raise exception 'Paginação inválida' using errcode='22023';
 end if;
 if p_from>p_to then raise exception 'A data inicial deve ser anterior à final' using errcode='22023'; end if;
 if coalesce(p_status,'') not in ('','active','paused','none','ativo','inativo') then
   raise exception 'Status inválido' using errcode='22023';
 end if;
 with native_visible as materialized (
 select id,id_crm,atendimento_humano,status from public.lead
 where id_empresa=p_company_id and (config->>'atendimento_ia')::boolean
 ), native_unique as (
 select id_crm,min(id) as id from native_visible where id_crm is not null
 group by id_crm having count(*)=1
 ), base as materialized (
   select c.id,c.id_empresa,c.lead_id,c.nome,c.telefone,c.email,c.id_empreendimento,c.crm_stage_id,c.crm_assigned_to,
     c.created_at,c.updated_at,c.status,e.nome as development_name,
     s.nome as stage_name,s.cor as stage_color,s.id_funnel,
     u.nome as owner_name,
     a.id as resolved_legacy_id,
     jsonb_build_object(
       'development',case when c.id_empreendimento is null then 'absent' when e.id is null then 'unavailable' else 'resolved' end,
       'owner',case when c.crm_assigned_to is null then 'absent' when u.id is null then 'unavailable' else 'resolved' end,
       'stage',case when c.crm_stage_id is null then 'absent' when s.id is null then 'unavailable' else 'resolved' end,
       'legacy',case when a.id is not null then case when c.lead_id is not null then 'explicit' else 'unique-crm-reference' end when c.lead_id is not null then 'unavailable' else 'unlinked' end
     ) as reference_state,
     case when a.id is null then 'none'
          when a.atendimento_humano or lower(a.status)='atendimento humano' then 'paused'
          else 'active' end as ai_status,
     m.atendimento_ia
   from public.crm_leads c
   cross join lateral (select (config->>'atendimento_ia')::boolean as atendimento_ia) m
   left join public.empreendimento e on e.id=c.id_empreendimento and e.id_empresa=c.id_empresa
   left join public.crm_stages s on s.id=c.crm_stage_id and s.id_empresa=c.id_empresa and s.module='ia'
   left join public.crm_users u on u.id=c.crm_assigned_to and u.id_empresa=c.id_empresa
   left join native_unique link on c.lead_id is null and link.id_crm=c.id::text
   left join native_visible a on a.id=coalesce(c.lead_id,link.id) and m.atendimento_ia
   where c.id_empresa=p_company_id
 ), filtered as materialized (
   select b.* from base b
   where (coalesce(trim(p_search),'')='' or strpos(lower(coalesce(b.nome,'')||' '||coalesce(b.email,'')||' '||coalesce(b.telefone,'')||' '||b.id::text),lower(trim(p_search)))>0
     or (length(regexp_replace(p_search,'[^0-9]','','g'))>=3 and p_search !~ '[[:alpha:]]'
       and strpos(regexp_replace(b.telefone,'[^0-9]','','g'),regexp_replace(p_search,'[^0-9]','','g'))>0))
     and (
       (b.atendimento_ia and (p_funnel_id is null or b.id_funnel=p_funnel_id)
         and (p_stage_id is null or b.crm_stage_id=p_stage_id)
         and (p_owner_id is null or b.crm_assigned_to=p_owner_id))
       or (not b.atendimento_ia and (
         (p_funnel_id is null and p_stage_id is null and p_owner_id is null)
         or exists(select 1 from public.crm_opportunities o
           where o.lead_id=b.id and o.id_empresa=b.id_empresa and (config->>'crm')::boolean and (p_funnel_id is null or o.funnel_id=p_funnel_id)
             and (p_stage_id is null or o.stage_id=p_stage_id)
             and (p_owner_id is null or o.assigned_to=p_owner_id)))))
     and (p_development_id is null or b.id_empreendimento=p_development_id)
     and (p_tag_id is null or exists(select 1 from public.crm_lead_tags lt join public.crm_tags t on t.id=lt.tag_id and t.id_empresa=b.id_empresa where lt.lead_id=b.id and t.id=p_tag_id))
     and (coalesce(p_status,'')='' or (b.atendimento_ia and b.ai_status=p_status) or (not b.atendimento_ia and b.status=p_status))
     and (p_from is null or b.created_at >= (p_from::timestamp at time zone 'America/Sao_Paulo'))
     and (p_to is null or b.created_at < ((p_to+1)::timestamp at time zone 'America/Sao_Paulo'))
 ), page_ids as materialized (
   select * from filtered order by created_at desc nulls last,id desc limit p_size offset p_page*p_size
 ), page_rows as (
   select c.*,
     coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome,'cor',t.cor) order by t.nome)
       from public.crm_lead_tags lt join public.crm_tags t on t.id=lt.tag_id and t.id_empresa=c.id_empresa
       where lt.lead_id=c.id),'[]'::jsonb) as tags,
     coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'title',o.title,'stage_id',o.stage_id,
         'stage_name',os.nome,'assigned_to',o.assigned_to,'funnel_id',o.funnel_id) order by o.created_at)
       from public.crm_opportunities o left join public.crm_stages os on os.id=o.stage_id and os.id_empresa=o.id_empresa
       where o.lead_id=c.id and o.id_empresa=c.id_empresa and (config->>'crm')::boolean),'[]'::jsonb) as opportunities
   from page_ids c
 ) select jsonb_build_object(
   'total',(select count(*) from base),
   'today',(select count(*) from base where created_at >= (date_trunc('day',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
      and created_at < ((date_trunc('day',now() at time zone 'America/Sao_Paulo')+interval '1 day') at time zone 'America/Sao_Paulo')),
   'filtered',(select count(*) from filtered),
   'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc nulls last,r.id desc) from page_rows r),'[]'::jsonb)
 ) into result;
 return result;
end $function$
;
set local lock_timeout='1s';
alter table public.wa_message_status_events add column if not exists hub_execution_id text;
-- Keep the legacy void RPC available to other consumers.
create or replace function public.hub_record_wa_status(
 p_phone_number_id text,p_message_id text,p_recipient_id text,p_status text,
 p_timestamp_meta timestamptz,p_error_code text,p_error_message text,
 p_dedupe_key text,p_raw jsonb,p_execution_id text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare owner_id text;
begin
 if nullif(btrim(p_execution_id),'') is null or nullif(btrim(p_dedupe_key),'') is null then
   raise exception 'Missing event or execution identifier';
 end if;
 insert into public.wa_message_status_events(phone_number_id,message_id,recipient_id,status,timestamp_meta,
 error_code,error_message,dedupe_key,raw,hub_execution_id)
 values(p_phone_number_id,p_message_id,p_recipient_id,p_status,p_timestamp_meta,
 p_error_code,p_error_message,p_dedupe_key,p_raw,p_execution_id)
 on conflict(dedupe_key) do nothing returning hub_execution_id into owner_id;
 if not found then
   -- A transport retry within the same execution may have lost its HTTP response.
   select hub_execution_id into owner_id from public.wa_message_status_events where dedupe_key=p_dedupe_key;
 end if;
 return jsonb_build_object('process_event',coalesce(owner_id=p_execution_id,false));
end $$;
revoke all on function public.hub_record_wa_status(text,text,text,text,timestamptz,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.hub_record_wa_status(text,text,text,text,timestamptz,text,text,text,jsonb,text) to service_role;
notify pgrst,'reload schema';
