-- Read-only checks after deployment. No message or token contents are returned.
do $test$
begin
 if not exists(select 1 from storage.buckets where id='hub-incoming-media' and not public)
 then raise exception 'Private bucket missing'; end if;
 if has_function_privilege('authenticated','public.hub_incoming_media_lookup(uuid,bigint,bigint)','execute')
 or has_function_privilege('anon','public.hub_incoming_media_lookup(uuid,bigint,bigint)','execute')
 then raise exception 'Internal media lookup exposed'; end if;
 if public.hub_incoming_media_lookup(gen_random_uuid(),null,null) is not null
 then raise exception 'Invalid archive ticket accepted'; end if;
 if public.hub_incoming_media_lookup(null,-1,-1) is not null
 then raise exception 'Invalid conversation accepted'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.wa_messages'::regclass and tgname='hub_capture_incoming' and tgenabled='O')
 then raise exception 'Archive trigger inactive'; end if;
end $test$;
