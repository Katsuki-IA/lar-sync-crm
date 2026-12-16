-- AR private pilot only. All wall times in America/Sao_Paulo.
create table private.ar_agenda_control(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false,
 next_check timestamptz not null default now(), request_id bigint, requested timestamptz,
 checked timestamptz, last_error text, upcoming int
);
insert into private.ar_agenda_control default values;
create table private.ar_agenda_log(
 kind text check(kind in ('morning','before','after')), task bigint, starts timestamp,
 request_id bigint unique not null, sent timestamptz default now(), http int,
 primary key(kind,task,starts)
);
revoke all on private.ar_agenda_control,private.ar_agenda_log from public,anon,authenticated;
alter table private.ar_agenda_control enable row level security;
alter table private.ar_agenda_log enable row level security;
alter table private.ar_dialog add column agenda_context text;

-- Keep the original task reference across correction and confirmation. Do not close
-- an appointment based only on a reply or on time elapsed.
create function private.ar_agenda_context() returns trigger language plpgsql
set search_path=pg_catalog,private as $$
begin
 if new.phase='read' and old.phase='confirm' and old.agenda_context is not null then
  new.feedback:=old.agenda_context||' — '||new.feedback;
 end if;
 if new.phase in ('done','off') or (new.phase='ask' and new.expires is distinct from old.expires
    and new.agenda_context is not distinct from old.agenda_context) then new.agenda_context:=null;end if;
 return new;
end $$;
create trigger ar_agenda_link before update of phase on private.ar_dialog
 for each row execute function private.ar_agenda_context();

create function private.ar_agenda_items(l jsonb)
returns table(task bigint, starts timestamp, label text, pre timestamp, post_time timestamp)
language sql stable security invoker set search_path=pg_catalog as $$
 with items as (
 select (t->>'id')::bigint id,
 case when t->>'data' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'
 and pg_input_is_valid(t->>'data','timestamp') then (t->>'data')::timestamp end dt,
 case when t->>'nome' ~ '^\[Teste AR [0-9a-f-]{36}\] Retorno$' then 'Retorno'
 when t->>'nome' like 'Visita. Lead #41074,%' then 'Visita' end kind,
 count(*) over(partition by t->>'id') copies,
 nullif(t->>'data_cancelamento','') is not null or nullif(t->>'data_conclusao','') is not null
 or coalesce(t->>'situacao','P') not in ('P','A') closed
 from jsonb_array_elements(case when jsonb_typeof(l->'tarefa')='array' then l->'tarefa' else '[]'::jsonb end) t
 where l->>'idlead'='41074' and l#>>'{gestor,id}'='117' and l#>>'{corretor,id}' is null
 and l#>>'{situacao,id}' not in ('3','6') and t->>'id' ~ '^[1-9][0-9]{0,16}$'
 )
 select id,dt,kind,dt-case when kind='Visita' then interval '1 hour' else interval '30 minutes' end,
 dt+case when kind='Visita' then interval '1 hour' else interval '15 minutes' end
 from items where dt is not null and kind is not null and copies=1 and not closed
 -- Known closed fixtures for which v1 returns null completion and cancellation dates.
 and id not in (48265,48266)
$$;

create function private.ar_agenda_plan(l jsonb, localnow timestamp)
returns table(kind text, task bigint, starts timestamp, scheduled timestamp, until_time timestamp, msg text)
language sql stable security invoker set search_path=pg_catalog,private as $$
 with agenda as (select * from ar_agenda_items(l)), morning as (
 select localnow::date+time '08:30' at_time,
 string_agg(to_char(starts,'HH24:MI')||' · '||label||' #'||task,chr(10) order by starts,task) block
 from agenda where starts::date=localnow::date and starts>localnow)
 select 'morning',0::bigint,at_time,at_time,at_time+interval '30 minutes',
 'Bom dia! Sua agenda de '||to_char(at_time,'DD/MM')||' para TESTE SECRETÁRIA KATSUKI (Brasília)'||chr(10)||block
 from morning where block is not null
 union all
 select 'before',task,starts,pre,starts,
 '🔔 '||label||' #'||task||' com TESTE SECRETÁRIA KATSUKI em '||to_char(starts,'DD/MM "às" HH24:MI')||' (Brasília).'
 from agenda
 union all
 select 'after',task,starts,post_time,post_time+interval '2 hours',
 case when label='Visita' then 'Como foi a visita' else 'Como foi o retorno' end||
 ' #'||task||' de '||to_char(starts,'DD/MM "às" HH24:MI')||' com TESTE SECRETÁRIA KATSUKI?'||chr(10)||
 'Conte como foi ou envie CANCELAR. Se precisar de novo retorno, indique hoje ou amanhã e o horário. Só registro após seu SIM.'
 from agenda
$$;

create function private.ar_agenda_dispatch(l jsonb, localnow timestamp) returns int
language plpgsql set search_path=pg_catalog,private as $$
declare d ar_dialog; a record; req bigint; n int:=0;
begin
 select * into strict d from ar_dialog where singleton for update;
 if d.phase in ('off','review') or not exists(select from ar_agenda_control where enabled)
 or coalesce(l#>>'{situacao,id}','') not in ('1','4','8','9','12')
 or l->>'nome' is distinct from 'TESTE SECRETÁRIA KATSUKI'
 or not exists(select from ar_pilot p join public.credentials c on c.id_empresa=19
   where p.enabled and l->>'telefone'='+'||p.destination and lower(l->>'email')=lower(c.cv_crm_email)
   and rtrim(c.cv_crm_url,'/')='https://ar.cvcrm.com.br') then return 0;end if;
 for a in select p.* from ar_agenda_plan(l,localnow) p
  where localnow>=scheduled and localnow<until_time
  and not exists(select from ar_agenda_log x where (x.kind,x.task,x.starts)=(p.kind,p.task,p.starts))
  order by scheduled,task
 loop
  if a.kind='after' then
   if d.phase<>'done' then continue;end if;
   update ar_dialog set phase='ask',expires=now()+interval '30 minutes',ticket=null,feedback=null,
    changed=now(),due=null,last_error=null,agenda_context='Feedback #'||a.task||' de '||to_char(a.starts,'DD/MM/YYYY HH24:MI')
   where singleton = true;
   d.phase:='ask';
  end if;
  req:=ar_say(a.msg);
  insert into ar_agenda_log(kind,task,starts,request_id) values(a.kind,a.task,a.starts,req);
  n:=n+1;
 end loop;
 return n;
end $$;

create function private.ar_agenda_tick() returns text language plpgsql
set search_path=pg_catalog,private as $$
declare s ar_agenda_control; r net._http_response; l jsonb; req bigint; n int; nxt timestamp;
 localnow timestamp:=now() at time zone 'America/Sao_Paulo';
begin
 if not pg_try_advisory_xact_lock(1941075) then return 'busy';end if;
 select * into strict s from ar_agenda_control where singleton for update;
 if not s.enabled or not exists(select from ar_pilot where enabled and md5(destination)='39cc167081477904995fa08adf70d4fa')
 or not exists(select from public.hub_company_modules where id_empresa=19 and crm)
 or not exists(select from public.hub_whatsapp_channels where id_empresa=19 and enabled and not auto_send and instance='secretaria-andrade-ribeiro')
 then return 'off';end if;
 update ar_agenda_log a set http=coalesce(h.status_code,0) from net._http_response h
 where h.id=a.request_id and a.http is null;
 if s.request_id is null then
  if s.next_check>now() then return 'idle';end if;
  select net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
   params:='{"idlead":"41074","limit":"1"}',
   headers:=jsonb_build_object('email',cv_crm_email,'token',cv_crm_token),timeout_milliseconds:=25000)
   into strict req from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
  update ar_agenda_control set request_id=req,requested=now() where singleton = true;
  return 'reading';
 end if;
 select * into r from net._http_response where id=s.request_id;
 if not found and s.requested>now()-interval '90 seconds' then return 'waiting';end if;
 begin
  if r.status_code is distinct from 200 or s.requested<now()-interval '90 seconds'
   or r.content::jsonb->>'total' is distinct from '1' then raise exception 'stale or invalid CV response';end if;
  l:=r.content::jsonb#>'{leads,0}';
  if l->>'idlead' is distinct from '41074' or l#>>'{gestor,id}' is distinct from '117'
   or l#>>'{corretor,id}' is not null or l->>'nome' is distinct from 'TESTE SECRETÁRIA KATSUKI'
   or l->>'telefone' is distinct from '+'||(select destination from ar_pilot)
   or lower(l->>'email') is distinct from (select lower(cv_crm_email) from public.credentials where id_empresa=19)
   then raise exception 'lead mismatch';end if;
  n:=ar_agenda_dispatch(l,localnow);
  select min(case when scheduled>localnow then scheduled else localnow+interval '1 minute' end) into nxt
  from ar_agenda_plan(l,localnow) p where until_time>localnow
   and not exists(select from ar_agenda_log x where (x.kind,x.task,x.starts)=(p.kind,p.task,p.starts));
  update ar_agenda_control set checked=now(),last_error=null,request_id=null,
   upcoming=(select count(*) from ar_agenda_items(l) where starts>localnow),
   next_check=least(now()+interval '10 minutes',nxt at time zone 'America/Sao_Paulo')
  where singleton = true;
 exception when others then
  update ar_agenda_control set last_error=case when sqlstate='P0001' then sqlerrm else sqlstate end,
   request_id=null,next_check=now()+interval '1 minute' where singleton = true;
  return 'failed';
 end;
 return 'checked '||n;
end $$;
revoke all on function private.ar_agenda_context(),private.ar_agenda_items(jsonb),
 private.ar_agenda_plan(jsonb,timestamp),private.ar_agenda_dispatch(jsonb,timestamp),private.ar_agenda_tick()
 from public,anon,authenticated;

-- Allow follow-up on an active visit only when it came from the agenda prompt.
do $$
declare fn text; guard text:='or l#>>''{situacao,id}'' is distinct from ''1'' then raise exception ''identity''';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc
 where pronamespace='private'::regnamespace and proname='ar_dialog_tick';
 if position(guard in fn)=0 then raise exception 'unexpected dialog guard';end if;
 execute replace(fn,guard,$guard$or (l#>>'{situacao,id}' is distinct from '1' and
       (d.agenda_context is null or coalesce(l#>>'{situacao,id}','') not in ('4','8','9','12')))
      then raise exception 'identity'$guard$);
end $$;
