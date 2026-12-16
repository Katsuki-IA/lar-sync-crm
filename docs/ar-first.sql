-- AR pilot: no automatic CV changes. Only new broker assignments enter the queue.
create table private.ar_first_watch(
 assignment bigint primary key, lead bigint not null, broker int not null, initial_stage int not null,
 assigned timestamptz not null, first_due timestamptz not null, second_due timestamptz not null,
 step int not null default 1 check(step in (1,2)), next_check timestamptz not null,
 read_id bigint, requested timestamptz, attempts int not null default 0,
 outcome text, finished timestamptz
);
create index ar_first_pending on private.ar_first_watch(next_check) where outcome is null;
create table private.ar_first_log(
 assignment bigint references private.ar_first_watch on delete cascade, step int check(step in (1,2)),
 queued timestamptz not null default now(), request_id bigint unique not null, http int,
 primary key(assignment,step)
);
revoke all on private.ar_first_watch,private.ar_first_log from public,anon,authenticated;
alter table private.ar_first_watch enable row level security;
alter table private.ar_first_log enable row level security;

create function private.ar_business_due(base timestamptz, minutes int) returns timestamptz
language plpgsql stable strict set search_path=pg_catalog as $$
declare t timestamp:=base at time zone 'America/Sao_Paulo'; span interval:=make_interval(mins=>minutes); room interval;
begin
 if minutes not between 0 and 1440 then raise exception 'invalid interval';end if;
 loop
  if t::time>=time '18:00' then t:=(t::date+1)+time '08:00';end if;
  while extract(isodow from t)>5 loop t:=(t::date+1)+time '08:00';end loop;
  t:=greatest(t,t::date+time '08:00');
  room:=t::date+time '18:00'-t;
  if span<room then return (t+span) at time zone 'America/Sao_Paulo';end if;
  span:=span-room;t:=(t::date+1)+time '08:00';
 end loop;
end $$;

create function private.ar_first_register(a bigint,lid bigint,b int,stage int,ts timestamptz)
returns void language plpgsql set search_path=pg_catalog,private as $$
begin
 update ar_first_watch set outcome='reassigned',finished=now() where lead=lid and outcome is null and assignment<>a;
 if lid=41074 or stage not in (1,2,4) or not exists(select from ar_cv_broker where broker=b) then return;end if;
 insert into ar_first_watch(assignment,lead,broker,initial_stage,assigned,first_due,second_due,next_check)
 values(a,lid,b,stage,ts,ar_business_due(ts,30),ar_business_due(ts,120),ar_business_due(ts,30))
 on conflict(assignment) do nothing;
end $$;

create function private.ar_first_check(l jsonb,w private.ar_first_watch) returns text
language plpgsql stable set search_path=pg_catalog,private as $$
declare item jsonb; ts timestamp;
begin
 if l->>'idlead' is distinct from w.lead::text or coalesce(l#>>'{situacao,id}','') !~ '^[1-9][0-9]*$'
 then return 'invalid';end if;
 if l#>>'{corretor,id}' is distinct from w.broker::text then return 'transferred';end if;
 if l#>>'{situacao,id}' is distinct from w.initial_stage::text then return 'stage_changed';end if;
 for item in select value from jsonb_array_elements(coalesce(nullif(l->'interacao','null'),'[]'))
  union all select value from jsonb_array_elements(coalesce(nullif(l->'tarefa','null'),'[]'))
 loop
  if not coalesce(pg_input_is_valid(item->>'data_cad','timestamp'),false) then return 'uncertain';end if;
  ts:=(item->>'data_cad')::timestamp;
  if ts>=date_trunc('second',w.assigned at time zone 'America/Sao_Paulo') then return 'updated';end if;
 end loop;
 return 'pending';
exception when others then return 'invalid';
end $$;

-- Add a queue entry in the very same transaction that sends the original assignment.
do $$
declare fn text; anchor text:='insert into ar_alert(request_id,lead,broker) values(req,e.lead,b);';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_process'
 and pronamespace='private'::regnamespace and position(anchor in prosrc)>0 and position('ar_first_register' in prosrc)=0;
 execute replace(fn,anchor,anchor||$hook$
      perform ar_first_register(req,e.lead,b,(l#>>'{situacao,id}')::int,e.received);$hook$);
end $$;

create function private.ar_first_tick() returns text language plpgsql
set search_path=pg_catalog,private as $$
declare w ar_first_watch; r net._http_response; result text; l jsonb; req bigint; who text; msg text;
 localnow timestamp:=now() at time zone 'America/Sao_Paulo'; sent_count int:=0;
begin
 if not pg_try_advisory_xact_lock(19121504) then return 'busy';end if;
 update ar_first_log x set http=coalesce(h.status_code,0) from net._http_response h
 where h.id=x.request_id and x.http is null;
 delete from ar_first_watch where assigned<now()-interval '30 days';
 if extract(isodow from localnow)>5 or localnow::time<time '08:00' or localnow::time>=time '18:00' then return 'outside';end if;
 if not exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19
  join public.hub_company_modules m using(id_empresa) where p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa'
  and c.enabled and not c.auto_send and c.instance='secretaria-andrade-ribeiro' and m.crm) then return 'disabled';end if;
 for w in select * from ar_first_watch where outcome is null and next_check<=now()
  order by next_check limit 15 for update skip locked loop
  result:=null;
  select label into who from ar_cv_broker where broker=w.broker;
  if who is null or w.lead=41074 or not exists(select from ar_owner where lead=w.lead and broker=w.broker)
   or exists(select from ar_alert where lead=w.lead and request_id>w.assignment)
   then result:='transferred';
  elsif not exists(select from ar_alert where request_id=w.assignment and lead=w.lead and broker=w.broker and status between 200 and 299)
   then result:='assignment_unconfirmed';
  elsif now()>ar_business_due(w.second_due,30) then result:='expired';
  elsif exists(select from ar_event where lead=w.lead and failed) then result:='event_failed';
  elsif exists(select from ar_event where lead=w.lead) or
   exists(select from ar_dialog where phase not in ('done','off') and expires>now()) then
   update ar_first_watch set read_id=null,next_check=now()+interval '1 minute' where assignment=w.assignment;continue;
  elsif w.step=1 and now()>=w.second_due then
   -- Skip a stale first reminder rather than sending two back to back.
   update ar_first_watch set step=2,read_id=null,attempts=0 where assignment=w.assignment;continue;
  elsif w.read_id is null then
   select net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
    params:=jsonb_build_object('idlead',w.lead::text,'limit','1'),
    headers:=jsonb_build_object('email',cv_crm_email,'token',cv_crm_token),timeout_milliseconds:=20000)
    into strict req from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
   update ar_first_watch set read_id=req,requested=now(),attempts=attempts+1 where assignment=w.assignment;
   continue;
  else
   select * into r from net._http_response where id=w.read_id;
   if not found and w.requested>now()-interval '90 seconds' then continue;end if;
   result:='invalid';
   begin
    if r.status_code=200 and w.requested>now()-interval '90 seconds' and r.content::jsonb->>'total'='1'
     and jsonb_array_length(r.content::jsonb->'leads')=1 then
     l:=r.content::jsonb#>'{leads,0}'; result:=ar_first_check(l,w);
    end if;
   exception when others then result:='invalid';end;
   if result='invalid' and w.attempts<3 then
    update ar_first_watch set read_id=null,next_check=now()+interval '1 minute' where assignment=w.assignment;continue;
   end if;
   if result='pending' then
    if exists(select from ar_first_log where assignment=w.assignment and step=w.step) then result:='duplicate';
    else
     msg:=concat_ws(chr(10),'🧪 *TESTE | Andrade Ribeiro · Primeiro atendimento*',
      case when w.step=1 then '⏳ 30 minutos úteis' else '⏰ 2 horas úteis' end||' sem novo registro no CV',
      'Oi, '||who||'! Conseguiu falar com '||left(regexp_replace(coalesce(nullif(l->>'nome',''),'o cliente'),'[[:cntrl:]]',' ','g'),60)||' (lead #'||w.lead||')?',
      '🏢 '||left(l#>>'{empreendimento,0,nome}',70),
      'Atribuição detectada em '||to_char(w.assigned at time zone 'America/Sao_Paulo','DD/MM "às" HH24:MI')||'.',
      'Prévia privada. Nenhuma resposta será gravada neste lead.');
     select net.http_post(url:=t.base_url||'/send/text',
      headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
      body:=jsonb_build_object('number',p.destination,'text',msg,'linkPreview',false),timeout_milliseconds:=20000)
      into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
      join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
      where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
      and p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';
     insert into ar_first_log(assignment,step,request_id) values(w.assignment,w.step,req);
     sent_count:=sent_count+1;
     if w.step=1 then
      update ar_first_watch set step=2,next_check=greatest(second_due,ar_business_due(now(),30)),read_id=null,attempts=0
       where assignment=w.assignment;continue;
     end if;
     result:='finished';
    end if;
   end if;
  end if;
  update ar_first_watch set outcome=result,finished=now(),read_id=null where assignment=w.assignment;
 end loop;
 return 'queued '||sent_count;
end $$;
revoke all on function private.ar_business_due(timestamptz,int),private.ar_first_register(bigint,bigint,int,int,timestamptz),
 private.ar_first_check(jsonb,private.ar_first_watch),private.ar_first_tick() from public,anon,authenticated;
