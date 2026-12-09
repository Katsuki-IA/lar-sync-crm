-- Andrade Ribeiro (19). Read-only upstream. No WhatsApp or CRM writes.
create table private.ar_cv_team (
 manager_id int primary key, team text unique not null, manager text not null
);
insert into private.ar_cv_team values
 (313,'Central de Vendas AR','Ivonete'),(120,'Casaredo','Solange'),
 (222,'Bravacasa','Liliane'),(188,'Massayó','Lucas'),(285,'Casagora','Flávia');
create table private.ar_cv_broker (
 broker int primary key, manager_id int not null references private.ar_cv_team, label text not null
);
insert into private.ar_cv_broker values
 (126,313,'Joessi'),(317,313,'Gabriela'),(318,313,'Priscila'),
 (7,120,'Iverson'),(5,120,'Áurea'),(3,120,'Correia'),(4,120,'Nivaldo'),
 (222,222,'Liliane'),(24,222,'Cláudio'),(61,222,'Cármen'),(287,222,'João'),(220,222,'Cristina'),
 (188,188,'Lucas'),(207,188,'Sheila'),(198,188,'Simone'),(307,188,'Márcio'),
 (285,285,'Flávia');
create table private.ar_cv_state (
 singleton boolean primary key default true check(singleton), started timestamptz,
 published timestamptz, next_run timestamptz default now(), failure text, paused boolean default false
);
insert into private.ar_cv_state default values;
create table private.ar_cv_pages (
 broker int references private.ar_cv_broker, pos int, request_id bigint unique, sent timestamptz,
 attempts int default 0, total int, primary key(broker,pos)
);
create table private.ar_cv_portfolio (
 lead bigint primary key, broker int not null references private.ar_cv_broker,
 stage int not null, stage_name text not null, created_cv timestamp,
 last_record timestamp, projects text[], phone text
);
create table private.ar_cv_stage (like private.ar_cv_portfolio including all);
revoke all on private.ar_cv_team,private.ar_cv_broker,private.ar_cv_state,private.ar_cv_pages,
 private.ar_cv_portfolio,private.ar_cv_stage from public,anon,authenticated;
create or replace function private.ar_cv_tick() returns text language plpgsql security invoker
set search_path=pg_catalog,private as $$
declare s ar_cv_state; p ar_cv_pages; r net._http_response; j jsonb; n int; cnt int; err text;
begin
 if not pg_try_advisory_xact_lock(19190609) then return 'busy';end if;
 select * into strict s from ar_cv_state for update;
 if s.paused or s.next_run>now() then return 'idle';end if;
 if not exists(select 1 from public.hub_company_modules where id_empresa=19 and crm) then return 'disabled';end if;
 if s.started is null then
  delete from ar_cv_stage;delete from ar_cv_pages;
  insert into ar_cv_pages(broker,pos) select broker,0 from ar_cv_broker;
  update ar_cv_state set started=now(),failure=null;
 end if;
 for p in select * from ar_cv_pages where total is null and request_id is not null order by broker,pos loop
  select * into r from net._http_response where id=p.request_id;
  if not found and p.sent>now()-interval '3 minutes' then continue;end if;
  err:=null;
  begin
   if r.status_code is distinct from 200 then raise exception 'HTTP %',coalesce(r.status_code,0);end if;
   j:=r.content::jsonb;n:=(j->>'total')::int;
   if n is null or n<0 or n>100000 or (j->>'offset')::int is distinct from p.pos
    or (j->>'codigo')::int is distinct from 200 or
    jsonb_array_length(coalesce(nullif(j->'leads','null'),'[]'))<>least(100,n-p.pos)
    then raise exception 'invalid page';end if;
   if p.pos>0 and n<>(select total from ar_cv_pages where broker=p.broker and pos=0)
    then raise exception 'changed total';end if;
   insert into ar_cv_stage
   select (l->>'idlead')::bigint,(l#>>'{corretor,id}')::int,(l#>>'{situacao,id}')::int,
    l#>>'{situacao,nome}',nullif(l->>'data_cad','')::timestamp,
    (select max(nullif(i->>'data_cad','')::timestamp) from jsonb_array_elements(coalesce(nullif(l->'interacao','null'),'[]')) i),
    array(select e->>'nome' from jsonb_array_elements(coalesce(nullif(l->'empreendimento','null'),'[]')) e),
    case when (l#>>'{situacao,id}')::int not in (3,6) then l->>'telefone' end
   from jsonb_array_elements(coalesce(nullif(j->'leads','null'),'[]')) l
   where (l#>>'{corretor,id}')::int=p.broker;
   get diagnostics cnt=row_count;
   if cnt<>least(100,n-p.pos) then raise exception 'owner mismatch';end if;
   if p.pos=0 then
    insert into ar_cv_pages(broker,pos) select p.broker,g from generate_series(100,n-1,100) g;
   end if;
   update ar_cv_pages set total=n where broker=p.broker and pos=p.pos;
  exception when others then
   err:=case when r.status_code is distinct from 200 then 'HTTP '||coalesce(r.status_code,0)
    when sqlstate='P0001' then sqlerrm else sqlstate end;
  end;
  delete from net._http_response where id=p.request_id;
  if err is not null then
   update ar_cv_pages set request_id=null where broker=p.broker and pos=p.pos;
   update ar_cv_state set failure=err||' broker '||p.broker||' page '||p.pos;
   if p.attempts>=3 then
    update ar_cv_state set started=null,next_run=now()+interval '30 minutes';
    return 'failed';
   end if;
  end if;
 end loop;
 if not exists(select 1 from ar_cv_pages where total is null) then
  if (select count(*) from ar_cv_stage) is distinct from (select sum(total) from ar_cv_pages where pos=0)
    or (select count(*) from ar_cv_pages where pos=0)<>17 then raise exception 'incomplete snapshot';end if;
  delete from ar_cv_portfolio;
  insert into ar_cv_portfolio select * from ar_cv_stage;
  delete from ar_cv_stage;
  update ar_cv_state set published=now(),started=null,next_run=now()+interval '1 hour',failure=null;
  return 'published';
 end if;
 with batch as (select broker,pos from ar_cv_pages where total is null and request_id is null
  order by attempts,pos,broker limit 10)
 update ar_cv_pages a set request_id=net.http_get(
  url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
  params:=jsonb_build_object('idcorretor',a.broker::text,'offset',a.pos::text,'limit','100'),
  headers:=(select jsonb_build_object('email',cv_crm_email,'token',cv_crm_token,'Accept','application/json')
   from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br'),
  timeout_milliseconds:=45000),sent=now(),attempts=a.attempts+1
 from batch b where a.broker=b.broker and a.pos=b.pos;
 return 'running';
end $$;
revoke all on function private.ar_cv_tick() from public,anon,authenticated;
