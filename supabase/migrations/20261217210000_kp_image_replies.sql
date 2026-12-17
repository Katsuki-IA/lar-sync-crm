-- Resolve a single leading image per turn from the company's own catalog.
create function private.kp_image_id(company bigint, msg text) returns text
language sql stable strict set search_path='' as $$
 select i.id_imagem from public.imagens i
 where company in (35,36) and i.id_empresa=company
 and i.id_imagem=(regexp_match(msg,'(?i)^[[:space:]]*\[IMG[[:space:]]*:[[:space:]]*([A-Za-z0-9_-]{10,128})[[:space:]]*\]'))[1]
 limit 1
$$;
revoke all on function private.kp_image_id(bigint,text) from public,anon,authenticated;

create function private.kp_media_bubbles(company bigint,msg text) returns text[]
language plpgsql stable strict set search_path='' as $$
declare file_id text; cleaned text; parts text[]:='{}';
begin
 if msg !~* '\[IMG[[:space:]]*:' then return private.kp_bubbles(msg); end if;
 file_id:=private.kp_image_id(company,msg);
 cleaned:=btrim(regexp_replace(msg,'\[IMG[[:space:]]*:[^]\r\n]*(\]|$)', '', 'gin'),E' \r\n\t');
 if file_id is not null then parts:=array['[IMG: '||file_id||']']; end if;
 if cleaned<>'' then parts:=parts||private.kp_bubbles(cleaned); end if;
 if cardinality(parts)=0 then return array['Não consegui enviar a imagem agora.']; end if;
 return parts;
end $$;
revoke all on function private.kp_media_bubbles(bigint,text) from public,anon,authenticated;

create function private.kp_free_payload(company bigint,recipient text,msg text) returns jsonb
language plpgsql stable strict set search_path='' as $$
declare file_id text; base jsonb:=jsonb_build_object('messaging_product','whatsapp','to',recipient);
begin
 if msg ~* '\[IMG[[:space:]]*:' then
   file_id:=private.kp_image_id(company,msg);
   if file_id is not null then
     return base||jsonb_build_object('type','image','image',jsonb_build_object('link','https://drive.google.com/uc?export=download&id='||file_id));
   end if;
   msg:='Não consegui enviar a imagem agora.';
 end if;
 return base||jsonb_build_object('type','text','text',jsonb_build_object('body',msg));
end $$;
revoke all on function private.kp_free_payload(bigint,text,text) from public,anon,authenticated;

do $patch$
declare f text;
begin
 f:=pg_get_functiondef('private.kp_rehearse(jsonb,bigint,text)'::regprocedure);
 f:=replace(f,'private.kp_bubbles(answer)','private.kp_media_bubbles(35,answer)');
 f:=replace(f,$old$payload:=jsonb_build_object('messaging_product','whatsapp','to',sender,'type','text',
   'biz_opaque_callback_data','kp35-rehearsal','text',jsonb_build_object('body',answer));$old$,
 $new$payload:=private.kp_free_payload(35,sender,answer)||jsonb_build_object('biz_opaque_callback_data','kp35-rehearsal');$new$);
 if f not like '%kp_media_bubbles%' or f not like '%kp_free_payload%' then raise exception 'Unexpected rehearsal'; end if;
 execute f;
 f:=pg_get_functiondef('private.kp_claim(text,timestamptz)'::regprocedure);
 f:=replace(f,'private.kp_bubbles(j.body)','private.kp_media_bubbles(cfg.id_empresa,j.body)');
 f:=replace(f,$old$payload:=jsonb_build_object('messaging_product','whatsapp','to',c.phone,'type','text','text',jsonb_build_object('body',v_body));$old$,
 $new$payload:=private.kp_free_payload(cfg.id_empresa,c.phone,v_body);
    if payload->>'type'='image' then v_body:='📷 Imagem'; else v_body:=payload#>>'{text,body}'; end if;$new$);
 if f not like '%kp_media_bubbles%' or f not like '%kp_free_payload%' then raise exception 'Unexpected campaign'; end if;
 execute f;
end $patch$;
