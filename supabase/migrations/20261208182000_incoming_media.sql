insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('hub-incoming-media','hub-incoming-media',false,33554432,array['image/jpeg','image/png','image/webp','video/mp4','video/3gpp'])
on conflict(id) do nothing;

-- Share the history cursor sequence without inserting synthetic messages into AI memory.
create table if not exists private.hub_incoming_media(
 message_id uuid primary key references public.wa_messages(id) on delete cascade,
 cursor_id bigint unique not null default nextval('public.n8n_chat_conversas_id_seq'),
 company bigint not null, kind text not null check(kind in ('image','video')),
 ticket uuid unique default gen_random_uuid(), queued_at timestamptz default now(), request_id bigint
);
create index if not exists hub_incoming_company on private.hub_incoming_media(company,cursor_id);
revoke all on private.hub_incoming_media from public,anon,authenticated;

create or replace function private.hub_archive_incoming(mid uuid) returns void
language plpgsql security definer set search_path='' as $$
declare token uuid; rid bigint;
begin
 insert into private.hub_incoming_media(message_id,company,kind)
 select w.id,min(cr.id_empresa),case when coalesce(w.raw->'message',w.raw#>'{value,messages,0}')#>>'{image,id}' is not null then 'image' else 'video' end
 from public.wa_messages w join public.credentials cr on cr.whatsapp_business_id=w.phone_number_id
 where w.id=mid and w.direction='inbound' and (w.tenant_id is null or w.tenant_id=cr.id_empresa)
 and (coalesce(w.raw->'message',w.raw#>'{value,messages,0}')#>>'{image,id}' is not null
 or coalesce(w.raw->'message',w.raw#>'{value,messages,0}')#>>'{video,id}' is not null)
 group by w.id having count(distinct cr.id_empresa)=1
 on conflict do nothing returning ticket into token;
 if token is null then return;end if;
 select net.http_post(url:='https://tswdxgefmhjvjwafaxjl.supabase.co/functions/v1/conversation-incoming-media',
 body:=jsonb_build_object('ticket',token),timeout_milliseconds:=90000) into rid;
 update private.hub_incoming_media set request_id=rid where message_id=mid;
end $$;
revoke all on function private.hub_archive_incoming(uuid) from public,anon,authenticated;

create or replace function private.hub_capture_incoming() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform private.hub_archive_incoming(new.id);
 return new;
exception when others then
 raise warning 'Incoming media capture failed for % (%)',new.id,sqlstate;
 return new;
end $$;
drop trigger if exists hub_capture_incoming on public.wa_messages;
create trigger hub_capture_incoming after insert or update of raw on public.wa_messages
for each row when (new.direction='inbound' and
 (coalesce(new.raw->'message',new.raw#>'{value,messages,0}') ?| array['image','video']))
execute function private.hub_capture_incoming();

create or replace function public.hub_incoming_media_lookup(p_ticket uuid,p_chat bigint,p_lead bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item private.hub_incoming_media;
begin
 if p_ticket is not null then
   update private.hub_incoming_media set ticket=null
   where ticket=p_ticket and queued_at>now()-interval '15 minutes' returning * into item;
 else
   select a.* into item from private.hub_incoming_media a
   join public.lead l on l.id=p_lead and l.id_empresa=a.company
   where a.cursor_id=p_chat or exists(select 1 from public.n8n_chat_conversas c
     where c.id=p_chat and c.wa_message_id=a.message_id and c.id_empresa=a.company);
 end if;
 if item.message_id is null then return null;end if;
 return jsonb_build_object('message_id',item.message_id,'company',item.company,'kind',item.kind);
end $$;
revoke all on function public.hub_incoming_media_lookup(uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function public.hub_incoming_media_lookup(uuid,bigint,bigint) to service_role;
notify pgrst,'reload schema';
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
    case when media.message_id is not null then 'hub_incoming_media' else transport.source::text end,
    transport.message_id::text,
    transport.status_current::text,
    transport.error_code::text,
    transport.error_message::text
  from (
    (select chat.id,chat.numero::text,chat.type::text,chat.message,chat.time,chat.created_at,chat.wa_message_id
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
    order by (chat.id + 0) desc limit v_limit)
    union all
    (select a.cursor_id,w.from_wa_id::text,'human'::text,to_jsonb('['||a.kind||']'),
      w.timestamp_meta,w.created_at,w.id
     from private.hub_incoming_media a join public.wa_messages w on w.id=a.message_id
     where a.company=v_lead.id_empresa and (p_before_id is null or a.cursor_id<p_before_id)
       and not exists(select 1 from public.n8n_chat_conversas linked where linked.wa_message_id=w.id)
       and (w.wa_identity_id=v_lead.wa_identity_id
         or (w.wa_identity_id is null or v_lead.wa_identity_id is null) and (
           nullif(w.conversation_key,'')=v_lead.conversation_key
           or nullif(w.from_wa_id,'') in (v_lead_phone,v_identity_phone)))
     order by a.cursor_id desc limit v_limit)
  ) chat
  left join private.hub_incoming_media media on media.message_id=chat.wa_message_id and media.company=v_lead.id_empresa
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
