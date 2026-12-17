-- Free-form WhatsApp replies only. Preserve the whole turn in the AI history.
create function private.kp_bubbles(msg text) returns text[]
language plpgsql immutable strict set search_path='' as $$
declare line text; sentence text; buf text; result text[]:='{}'; cut int;
begin
 if length(msg)<=140 and msg !~ E'[\r\n]' then return array[msg]; end if;
 for line in select btrim(x) from regexp_split_to_table(msg,E'[\r\n]+') x loop
   if line='' then continue; end if;
   buf:='';
   for sentence in select x from regexp_split_to_table(line,'(?<=[.!?])[[:space:]]+(?=[[:upper:][:digit:]])') x loop
     if buf<>'' and buf !~ '(Sr|Sra|Dr|Dra|Av|Prof|R)\.$' and
        (length(buf)+length(sentence)>230 or sentence ~ '\?[!?.]*$' or
         (length(buf)>=24 and cardinality(result)=0)) then
       result:=array_append(result,buf); buf:='';
     end if;
     buf:=btrim(buf||' '||sentence);
     while length(buf)>320 loop
       cut:=321-strpos(reverse(left(buf,320)),' ');
       if cut>320 or cut<100 then exit; end if;
       result:=array_append(result,btrim(left(buf,cut))); buf:=ltrim(substr(buf,cut+1));
     end loop;
   end loop;
   if buf<>'' then result:=array_append(result,buf); end if;
 end loop;
 if cardinality(result)=0 then return array[msg]; end if;
 if cardinality(result)>8 then result:=result[1:7]||array[array_to_string(result[8:],E'\n')]; end if;
 return result;
end $$;

-- Separate receipts and idempotency keys. A continuation is only created on acceptance.
alter table private.kp_jobs add column bubble_no integer not null default 1,
 add column bubble_tail text[];
create unique index kp_jobs_step_bubble on private.kp_jobs(contact_id,step,bubble_no) where step<=5;
create unique index kp_jobs_reply_bubble on private.kp_jobs(reply_id,bubble_no) where reply_id is not null;
drop index private.kp_jobs_campaign_step_unique, private.kp_jobs_reply_unique;

alter table private.kp_test_operator add column pending_bubbles text[], add column bubble_to text, add column bubble_started timestamptz;
do $patch$
declare f text; orig text; fn regprocedure;
begin
 for fn in select oid::regprocedure from pg_proc where pronamespace='private'::regnamespace
 and proname in ('kp_resume_followups_native','kp_schedule_offer_followups','kp_claim','kp_complete','kp_rehearse') loop
  orig:=pg_get_functiondef(fn);
  f:=replace(orig,'on conflict(contact_id,step) where step<=5','on conflict(contact_id,step,bubble_no) where step<=5');
  f:=replace(f,'v_body:=j.body;', $sql$
    if cfg.id_empresa in (35,36) and j.bubble_no=1 then
      j.bubble_tail:=private.kp_bubbles(j.body);
      v_body:=j.bubble_tail[1]; j.bubble_tail:=j.bubble_tail[2:];
    else v_body:=j.body; end if;$sql$);
  f:=replace(f,'body=v_body where id=j.id','body=v_body,bubble_tail=j.bubble_tail where id=j.id');
  f:=replace(f,'if j.step=4 and c.generation=j.generation then',$sql$
 if j.step in (4,5,6) and c.id_empresa in (35,36) and cardinality(j.bubble_tail)>0 then
   if c.generation=j.generation then
     insert into private.kp_jobs(contact_id,step,due_at,generation,body,reply_id,bubble_no,bubble_tail)
     values(c.id,j.step,p_now,c.generation,j.bubble_tail[1],j.reply_id,j.bubble_no+1,j.bubble_tail[2:]);
   end if;
 elsif j.step=4 and c.generation=j.generation then$sql$);
  f:=replace(f,'payload:=jsonb_build_object(''messaging_product'',''whatsapp'',''to'',sender', $sql$
 update private.kp_test_operator set pending_bubbles=null, bubble_to=null where company=35;
 if p_generation is not null and p_decision in ('reply','handoff','declined') then
   op.pending_bubbles:=private.kp_bubbles(answer);
   answer:=op.pending_bubbles[1];
   update private.kp_test_operator set pending_bubbles=op.pending_bubbles[2:],bubble_to=sender,bubble_started=clock_timestamp() where company=35;
   if cardinality(op.pending_bubbles)>1 then
     perform cron.schedule('kp-rehearsal-bubbles','3 seconds','select private.kp_next_test_bubble()');
   end if;
 end if;
 payload:=jsonb_build_object('messaging_product','whatsapp','to',sender$sql$);
  if orig=f then raise exception 'Unexpected definition %',fn; end if;
  execute f;
 end loop;
end $patch$;

-- Run only during multipart simulations. Never retry uncertain sends.
create function private.kp_next_test_bubble() returns void language plpgsql set search_path='' as $$
declare op private.kp_test_operator; receipt net._http_response; rid bigint;
begin
 select * into strict op from private.kp_test_operator where company=35 for update;
 if coalesce(cardinality(op.pending_bubbles),0)>0 and op.state in ('waiting','finished')
    and op.expires_at>now() and op.bubble_to in (op.phone,left(op.phone,4)||substr(op.phone,6)) then
   select * into receipt from net._http_response where id=op.last_request;
   if not found and op.bubble_started>now()-interval '90 seconds' then return; end if;
   if receipt.status_code between 200 and 299 and receipt.content::jsonb#>>'{messages,0,id}' like 'wamid.%' then
     select net.http_post(url:='https://graph.facebook.com/v24.0/1436339762890531/messages',
       headers:=jsonb_build_object('Authorization','Bearer '||cr.whatsapp_access_token,'Content-Type','application/json'),
       body:=jsonb_build_object('messaging_product','whatsapp','to',op.bubble_to,'type','text',
         'biz_opaque_callback_data','kp35-rehearsal','text',jsonb_build_object('body',op.pending_bubbles[1])),
       timeout_milliseconds:=15000)
     into strict rid from public.credentials cr where cr.id_empresa=35 and cr.whatsapp_business_id='1436339762890531'
       and nullif(cr.whatsapp_access_token,'') is not null;
     update private.kp_test_operator set last_request=rid,pending_bubbles=op.pending_bubbles[2:] where company=35;
     if cardinality(op.pending_bubbles)>1 then return; end if;
   end if;
 end if;
 update private.kp_test_operator set pending_bubbles=null,bubble_to=null where company=35;
 if exists(select 1 from cron.job where jobname='kp-rehearsal-bubbles') then perform cron.unschedule('kp-rehearsal-bubbles'); end if;
end $$;
revoke all on function private.kp_next_test_bubble() from public,anon,authenticated;
