-- After ar-tester.sql. One report and up to ten contacts per WhatsApp message.
create table private.ar_daily_extra (
 day date references private.ar_daily_run(day) on delete cascade,
 part int check(part>1),sent_id bigint unique not null, highlights bigint[] not null,
 sent_at timestamptz default clock_timestamp(), http int, primary key(day,part)
);
alter table private.ar_daily_extra enable row level security;
revoke all on private.ar_daily_extra from public,anon,authenticated;

create or replace function private.ar_daily_summary(data jsonb, localnow timestamp)
returns table(msg text, highlights bigint[], active int)
language sql stable set search_path=pg_catalog,private as $$
with base as (
 select (l->>'idlead')::bigint id,(l#>>'{situacao,id}')::int stage,
 left(regexp_replace(coalesce(nullif(trim(l->>'nome'),''),'Sem nome'),'[[:cntrl:]*_~]+',' ','g'),45) client,
 left(regexp_replace(coalesce(nullif(trim(l#>>'{situacao,nome}'),''),'Etapa '||(l#>>'{situacao,id}')),'[[:cntrl:]*_~]+',' ','g'),60) label,
 regexp_replace(l->>'telefone','[[:space:]().-]','','g') phone,
 (select max((i->>'data_cad')::timestamp) from jsonb_array_elements(coalesce(nullif(l->'interacao','null'),'[]')) i
  where pg_input_is_valid(i->>'data_cad','timestamp')) last_seen,l
 from jsonb_array_elements(data) l where l#>>'{corretor,id}'='318'
), classified as (
 select *,case when last_seen<=localnow then localnow::date-last_seen::date end days
 from base where stage not in (3,6)
), stages as (
 select string_agg(label||': '||num,chr(10) order by stage,label) body
 from (select stage,label,count(*) num from classified group by stage,label) grouped
), report as (
 select count(*)::int n,count(*) filter(where days between 0 and 7) recent,
 count(*) filter(where days between 8 and 30) stale,count(*) filter(where days>30) critical,
 count(*) filter(where days is null) missing from classified
), priorities as (
 select *,row_number() over(order by days desc,id)-1 idx from classified where days>30
), pages as (
 select idx/10 part,array_agg(id order by idx) ids,string_agg(
 (idx%10+1)||'. *'||client||'* · #'||id||chr(10)||label||' · '||days||' dias sem registro'||chr(10)||
 case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
 then 'https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1')
 else 'Telefone indisponível ou inválido no CV.' end,chr(10)||chr(10) order by idx) contacts
 from priorities group by idx/10
)
select concat_ws(chr(10),
 case when coalesce(part,0)=0 then concat_ws(chr(10),
 '*Resumo diário | Andrade Ribeiro*','Central de Vendas AR · '||to_char(localnow,'DD/MM/YYYY'),'',
 'Olá, Priscila! Aqui é a Secretária com o resumo da sua carteira.','',
 'Carteira ativa: '||n,'Registro há até 7 dias: '||recent,'De 8 a 30 dias: '||stale,
 'Mais de 30 dias: '||critical,'Sem data válida: '||missing,'',
 case when n>0 then '*Etapas atuais*'||chr(10)||stages.body||chr(10) end,
 'Fora da carteira ativa, '||(select count(*) from base where stage=6)||' em Venda realizada e '||
 (select count(*) from base where stage=3)||' em Descartado.','',
 case when critical=0 then '🎯 Nenhum caso com mais de 30 dias sem registro.'
 else '🎯 Prioridade de hoje: revisar '||case when critical=1 then 'o único caso' else 'os '||critical||' casos' end||
 ' com mais de 30 dias sem registro.'||chr(10) end)
 else '*Resumo diário | Andrade Ribeiro · Priscila*' end,
 case when critical>10 then '*Leads prioritários · Parte '||(part+1)||' de '||((critical+9)/10)||'*' end,
 contacts),coalesce(ids,'{}'::bigint[]),n
from report cross join stages left join pages on true order by part
$$;

create or replace function private.ar_daily_tick(preview boolean default false) returns text language plpgsql
set search_path=pg_catalog,private as $$
declare
 localnow timestamp:=now() at time zone 'America/Sao_Paulo'; d date:=localnow::date;
 s ar_daily_run; r net._http_response; j jsonb; data jsonb:='[]'; rep record; i int; pos int;
 req bigint; total_expected int; part_no int:=0;
begin
 if not pg_try_advisory_xact_lock(193180815) then return 'busy';end if;
 if not exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19
 join public.hub_company_modules m using(id_empresa)
 where p.enabled and md5(p.destination)='bb2c71b0419cdca0c440ddc290fb13bc'
 and c.enabled and not c.auto_send and c.instance='secretaria-andrade-ribeiro' and m.crm)
 or not exists(select from ar_cv_broker where broker=318 and manager_id=313 and label='Priscila')
 then return 'disabled';end if;
 select * into s from ar_daily_run where day=d for update;
 if s.sent_id is not null then
  if s.http is null then
   update ar_daily_run a set http=coalesce(h.status_code,0) from net._http_response h
   where a.day=d and h.id=a.sent_id;
  end if;
  update ar_daily_extra a set http=coalesce(h.status_code,0) from net._http_response h
  where a.day=d and a.http is null and h.id=a.sent_id;
  return 'already queued';
 end if;
 if not coalesce(preview,false) and localnow::time not between time '08:13' and time '08:45' then return 'outside window';end if;
 if s.day is null or s.error is not null then
  if s.attempts>=3 then return 'paused';end if;
  req:=ar_daily_page(0);
  if req is null then return 'missing credential';end if;
  insert into ar_daily_run(day,requests) values(d,array[req])
  on conflict(day) do update set requests=excluded.requests,started=now(),attempts=ar_daily_run.attempts+1,
   total=null,error=null;
  return 'reading';
 end if;
 begin
  if s.started<now()-interval '5 minutes' then raise exception 'stale snapshot';end if;
  for i in 1..cardinality(s.requests) loop
   pos:=(i-1)*100;
   select * into r from net._http_response where id=s.requests[i];
   if not found then return 'waiting';end if;
   if r.status_code is distinct from 200 then raise exception 'CV unavailable';end if;
   j:=r.content::jsonb;
   if i=1 then
    total_expected:=(j->>'total')::int;
    if total_expected is null or total_expected not between 0 and 2000 then raise exception 'invalid total';end if;
   end if;
   if (j->>'offset')::int is distinct from pos or (j->>'total')::int is distinct from total_expected
    or (j->>'codigo')::int is distinct from 200
    or jsonb_array_length(coalesce(nullif(j->'leads','null'),'[]')) is distinct from least(100,total_expected-pos)
    then raise exception 'page changed';end if;
   data:=data||coalesce(nullif(j->'leads','null'),'[]');
  end loop;
  if jsonb_array_length(data)<total_expected then
   update ar_daily_run set total=total_expected,requests=requests||array(
    select ar_daily_page(g) from generate_series(cardinality(s.requests)*100,
      least(total_expected-1,(cardinality(s.requests)+5)*100-1),100) g order by g)
   where day=d;
   return 'paging';
  end if;
  if (select count(distinct (l->>'idlead')::bigint) from jsonb_array_elements(data) l
    where l#>>'{corretor,id}'='318' and (l#>>'{situacao,id}')::int>0 and (l->>'idlead')::bigint>0)
   <>total_expected then raise exception 'owner or duplicate mismatch';end if;
  if not coalesce(preview,false) and localnow::time<time '08:15' then return 'ready';end if;
  for rep in select * from ar_daily_summary(data,localnow) loop
  part_no:=part_no+1;
  if length(rep.msg)>3900 then raise exception 'message too long';end if;
  select net.http_post(url:=t.base_url||'/send/text',
   headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
   body:=jsonb_build_object('number',p.destination,'text',rep.msg,'linkPreview',false),timeout_milliseconds:=20000)
   into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
   join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
   where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
   and p.enabled and md5(p.destination)='bb2c71b0419cdca0c440ddc290fb13bc' and t.base_url='https://katsuki-prod.uazapi.com';
  if part_no=1 then
  update ar_daily_run set total=total_expected,sent_id=req,sent_at=now(),highlights=rep.highlights,active=rep.active where day=d;
  else
   insert into ar_daily_extra(day,part,sent_id,highlights) values(d,part_no,req,rep.highlights);
  end if;
  end loop;
  if part_no=0 then raise exception 'empty report';end if;
  return 'queued';
 exception when others then
  update ar_daily_run set error=case when sqlstate='P0001' then sqlerrm else sqlstate end where day=d;
  return 'failed';
 end;
end $$;
do $$
declare fn text; anchor text:='union all select d.sent_id,d.highlights,d.sent_at from ar_daily_run d';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_sources' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,$extra$union all select e.sent_id,e.highlights,e.sent_at from ar_daily_extra e
 where e.sent_at>now()-interval '24 hours' and e.http between 200 and 299
 $extra$||anchor);
end $$;
