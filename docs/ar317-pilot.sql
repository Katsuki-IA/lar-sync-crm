-- Run once after ar-new-lead and ar-daily-clean. Set ar.second_phone and ar.fixture_phone locally in the same transaction.
-- Isolated simulation for Gabriela. Writes gated by exact fixture identity.
create schema ar317;
revoke all on schema ar317 from public,anon,authenticated;
create table ar317.ar_pilot(
 singleton boolean primary key default true check(singleton), enabled boolean default false not null,
 destination text not null check(md5(destination)='7cd89ecac2e0961381641a8fd2ba483b'),
 lead_phone text not null check(md5(lead_phone)='7cd89ecac2e0961381641a8fd2ba483b')
);
insert into ar317.ar_pilot(destination,lead_phone)
 values(current_setting('ar.second_phone'),current_setting('ar.fixture_phone'));
do $$
declare tab text;
begin
 foreach tab in array array['ar_dialog','ar_dialog_seen','ar_review','ar_voice','ar_alert','ar_agenda_control','ar_agenda_log','ar_task_audit','ar_stage_attempt',
 'ar_daily_run','ar_daily_extra','ar_stale_run','ar_first_log','ar_first_watch','ar_queries'] loop
  execute format('create table ar317.%I (like private.%I including all)',tab,tab);
  execute format('alter table ar317.%I enable row level security',tab);
 end loop;
end $$;
alter table ar317.ar_pilot enable row level security;
insert into ar317.ar_agenda_control(enabled) values(true);
do $$
declare c record;
begin
 for c in select conname,pg_get_constraintdef(oid) def from pg_constraint
 where conrelid='ar317.ar_review'::regclass and pg_get_constraintdef(oid) like '%41074%' loop
 execute format('alter table ar317.ar_review drop constraint %I, add constraint %I %s',c.conname,c.conname,replace(c.def,'41074','41136'));
 end loop;
end $$;
insert into ar317.ar_dialog(phase,sender) select 'done',overlay(destination placing '' from 5 for 1) from ar317.ar_pilot;
alter table ar317.ar_dialog add constraint isolated_dialog check(sender is not null and md5(sender)='bcb747ca2c6b1e045599c5c2b9815183');
alter table ar317.ar_alert add constraint own_broker check(broker=317);
alter table ar317.ar_first_watch add constraint own_broker check(broker=317);
alter table ar317.ar_daily_extra add foreign key(day) references ar317.ar_daily_run(day) on delete cascade;
alter table ar317.ar_first_log add foreign key(assignment) references ar317.ar_first_watch(assignment) on delete cascade;

do $setup$
declare n text; fn text; i int; j int;
begin
 foreach n in array array['say','review_input','answer','dialog_tick','preview','agenda_items','agenda_plan','agenda_dispatch','agenda_tick',
  'task_demo','task_input','task_tick','task_result','stage_input','stage_edit_tick','stage_status','stage_text',
  'review_enabled','review_send','review_say','is_reply','prompt','inbox','thumb','turn',
  'booking_prepare','review_preview','review_text_tick','review_tick','review_transcript',
  'daily_page','daily_summary','daily_tick','sources','ask','query_text','stage_tick','query_tick',
  'first_register','first_check','first_tick','stale_summary','stale_tick'] loop
  select pg_get_functiondef(oid) into strict fn from pg_proc
   where pronamespace='private'::regnamespace and proname='ar_'||n;
  fn:=replace(fn,'FUNCTION private.ar_','FUNCTION ar317.ar_');
  fn:=replace(fn,'''pg_catalog'', ''private''','''pg_catalog'', ''ar317'', ''private''');
  fn:=replace(replace(fn,'private.ar_first_watch','ar317.ar_first_watch'),'private.ar_queries','ar317.ar_queries');
  fn:=replace(replace(replace(fn,'bb2c71b0419cdca0c440ddc290fb13bc','7cd89ecac2e0961381641a8fd2ba483b'),'318','317'),'Priscila','Gabriela');
  fn:=replace(fn,'private.ar_task_audit','ar317.ar_task_audit');
  fn:=replace(fn,'41074','41136');
  fn:=replace(fn,'TESTE SECRETÁRIA KATSUKI','TESTE SECRETÁRIA KATSUKI GABRIELA');
  fn:=replace(fn,'lower(cv.cv_crm_email)','''pilotoar3172026@example.com''');
  fn:=replace(fn,'lower(c.cv_crm_email)','''pilotoar3172026@example.com''');
  fn:=replace(fn,'(select lower(cv_crm_email) from public.credentials where id_empresa=19)','''pilotoar3172026@example.com''');
  if n='turn' then
   fn:=replace(fn,'if q is null or q='''' then return;end if;',$sim$if q is null or q='' then return;end if;
   if q='iniciar teste' and not spoken then q:='iniciar 41136';end if;
   if q in ('oi','ola','bom dia','boa tarde','boa noite') and a.lead is null then perform ar_ask('menu','done');return;end if;
   if q ~ '(^| )41074( |$)' then perform ar_review_say('Use INICIAR 41136 para o seu teste.');return;end if;$sim$);
  elsif n='review_transcript' then
   fn:=replace(fn,'perform ar_review_legacy_transcript(tok,words);','');
  elsif n='first_tick' then
   fn:=replace(fn,'19121504','19121704');
  elsif n='dialog_tick' then
   fn:=replace(fn,'d.agenda_context is null or coalesce(l#>>','coalesce(l#>>');
   fn:=replace(fn,'''permitir_alteracao'',true','''permitir_alteracao'',true,''ignorar_email'',true,''utilizar_fila_gestor'',false,''lead_utilizar_fila'',false,''utilizar_fila_corretor'',false');
  end if;
  if n not in ('agenda_items','stage_text') and strpos(fn,'''ar317'', ''private''')=0 then raise exception 'unexpected path %',n;end if;
  execute fn;
 end loop;
end $setup$;
-- The original webhook validates the instance and company before routing by sender.
do $$
declare fn text; anchor text;
begin
 select pg_get_functiondef('private.hub_secretary_call(text,text,text,jsonb)'::regprocedure) into fn;
 anchor:='if p_args ? ''p_thumb_target'' then';
 if strpos(fn,anchor)=0 then raise exception 'webhook';end if;
 execute replace(fn,anchor,$route$if exists(select from ar317.ar_pilot p cross join ar317.ar_dialog d
   where p_args->>'p_phone' in (p.destination,d.sender)) then
   if p_args ? 'p_thumb_target' then
    perform ar317.ar_thumb(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_thumb_target');
   elsif not ar317.ar_inbox(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_body',
    case when p_args->>'p_audio'='true' then p_args->>'p_event_id' end,p_args->>'p_reply_to')
    and coalesce(p_args->>'p_audio','false')<>'true' then
    perform ar317.ar_answer(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_body');
   end if;
   return jsonb_build_object('status','accepted');
  end if;
  $route$||anchor);
end $$;

create function ar317.notify_assignment() returns trigger language plpgsql
set search_path=pg_catalog,ar317,private as $$
declare req bigint; msg text;
begin
 if new.broker<>317 or not ar317.ar_review_enabled() then return new;end if;
 select convert_from(q.body,'UTF8')::jsonb->>'text' into strict msg
 from net.http_request_queue q where q.id=new.request_id and q.url='https://katsuki-prod.uazapi.com/send/text';
 select net.http_post(url:=t.base_url||'/send/text',
  headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
  body:=jsonb_build_object('number',p.destination,'text',msg,'linkPreview',false),timeout_milliseconds:=20000)
 into strict req from private.hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
 join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar317.ar_pilot p
 where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
 and p.enabled and t.base_url='https://katsuki-prod.uazapi.com';
 insert into ar317.ar_alert(request_id,lead,broker) values(req,new.lead,317);
 return new;
end $$;
create trigger ar317_notice after insert on private.ar_alert for each row when (new.broker=317)
 execute function ar317.notify_assignment();
create function ar317.watch_assignment() returns trigger language plpgsql
set search_path=pg_catalog,ar317,private as $$
declare req bigint;
begin
 select a.request_id into req from ar317.ar_alert a where a.lead=new.lead and a.sent=now() order by a.request_id desc limit 1;
 if found then perform ar317.ar_first_register(req,new.lead,317,new.initial_stage,new.assigned);end if;
 return new;
end $$;
create trigger ar317_follow after insert on private.ar_first_watch for each row when (new.broker=317)
 execute function ar317.watch_assignment();

-- Keep the shared schedules. All per-user work queues, responses and prompts remain separate.
do $$
declare n text; fn text; hook text; pos int;
begin
 foreach n in array array['query_tick','daily_tick','stale_tick','agenda_tick','first_tick','review_tick',
  'dialog_tick','review_preview','review_transcript','preview'] loop
  select pg_get_functiondef(oid) into strict fn from pg_proc where pronamespace='private'::regnamespace and proname='ar_'||n;
  pos:=strpos(fn,E'\nbegin\n');
  if pos=0 then raise exception 'missing entry %',n;end if;
  hook:=case n
   when 'review_preview' then 'if exists(select from ar317.ar_review where ticket=tok) then perform ar317.ar_review_preview(tok,result,action);return;end if;'
   when 'review_transcript' then 'if exists(select from ar317.ar_voice incoming where incoming.tok=ar_review_transcript.tok) then perform ar317.ar_review_transcript(tok,words);return;end if;'
   when 'preview' then 'if exists(select from ar317.ar_dialog where ticket=tok) then perform ar317.ar_preview(tok,intent);return;end if;'
   when 'dialog_tick' then 'return query select * from ar317.ar_dialog_tick();if found then return;end if;'
   when 'review_tick' then 'return query select * from ar317.ar_review_tick();if found then return;end if;'
   when 'first_tick' then 'update ar317.ar_alert a set status=coalesce(h.status_code,0) from net._http_response h where h.id=a.request_id and a.status is null;delete from ar317.ar_alert where sent<now()-interval ''30 days'';perform ar317.ar_first_tick();'
   when 'daily_tick' then 'if not preview then perform ar317.ar_daily_tick();end if;'
   when 'stale_tick' then 'if not preview then perform ar317.ar_stale_tick();end if;'
   else format('perform ar317.ar_%I();',n) end;
  if n not in ('review_preview','review_transcript','preview') then
   hook:='if exists(select from ar317.ar_pilot where enabled) then begin '||hook||
    ' exception when others then raise warning ''AR317 worker %'',sqlstate; end;end if;';
  end if;
  execute overlay(fn placing E'\nbegin\n '||hook||chr(10) from pos for 7);
 end loop;
end $$;
revoke all on all tables in schema ar317 from public,anon,authenticated;
revoke all on all functions in schema ar317 from public,anon,authenticated;
revoke all on all sequences in schema ar317 from public,anon,authenticated;
