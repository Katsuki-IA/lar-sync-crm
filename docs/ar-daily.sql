-- Private preview for AR 19 / Priscila 318. No CV mutations or public RPCs.
create table private.ar_daily_run (
 day date primary key, started timestamptz default now(), attempts int default 1,
 requests bigint[] not null, total int, sent_id bigint unique, sent_at timestamptz,
 http int, error text, highlights bigint[], active int
);
alter table private.ar_daily_run enable row level security;
revoke all on private.ar_daily_run from public,anon,authenticated;

create function private.ar_daily_summary(data jsonb, localnow timestamp)
returns table(msg text, highlights bigint[], active int)
language sql stable set search_path=pg_catalog,private as $$
with base as (
 select (l->>'idlead')::bigint id,(l#>>'{situacao,id}')::int stage,
 left(regexp_replace(coalesce(nullif(trim(l->>'nome'),''),'Sem nome'),'[[:cntrl:]*_~]+',' ','g'),45) client,
 left(regexp_replace(coalesce(nullif(l#>>'{empreendimento,0,nome}',''),'Sem empreendimento'),'[[:cntrl:]*_~]+',' ','g'),36) project,
 regexp_replace(l->>'telefone','[[:space:]().-]','','g') phone,
 (select max((i->>'data_cad')::timestamp) from jsonb_array_elements(coalesce(nullif(l->'interacao','null'),'[]')) i
  where pg_input_is_valid(i->>'data_cad','timestamp')) last_seen,l
 from jsonb_array_elements(data) l where l#>>'{corretor,id}'='318' and (l#>>'{situacao,id}')::int not in (3,6)
), tasks as (
 select id,case when t->>'nome' like 'Visita. Lead #'||id||',%' then 'Visita' else 'Tarefa' end kind,
 case when pg_input_is_valid(t->>'data','timestamp') then (t->>'data')::timestamp end dt
 from base cross join lateral jsonb_array_elements(coalesce(nullif(l->'tarefa','null'),'[]')) t
 where nullif(t->>'data_cancelamento','') is null and nullif(t->>'data_conclusao','') is null
 and coalesce(t->>'situacao','P') in ('P','A')
), today as (
 select id,min(dt) first_at,string_agg(kind||' '||to_char(dt,'HH24:MI'),' · ' order by dt) agenda
 from tasks where dt::date=localnow::date group by id
), classified as (
 select b.*,t.agenda,t.first_at,
 case when last_seen<=localnow then localnow::date-last_seen::date end days,
 stage=2 or exists(select from ar_alert a where a.broker=318 and a.lead=b.id
  and a.request_id<>136188 -- manually replayed assignment in the pilot
  and a.sent at time zone 'America/Sao_Paulo' between localnow-interval '24 hours' and localnow
  and (last_seen is null or last_seen<date_trunc('second',a.sent at time zone 'America/Sao_Paulo'))) waiting,
 (select max(day) from ar_daily_run where day<localnow::date and day>=localnow::date-30
  and http between 200 and 299 and b.id=any(highlights)) shown
 from base b left join today t using(id)
), priorities as (
 select *,row_number() over(order by first_at nulls last,waiting desc,
  shown nulls first,case when days>30 then 1 when days is null then 2 when days>7 then 3 else 4 end,
  days desc nulls last,id) pos from classified
 where agenda is not null or waiting or days is null or days>7
), report as (
 select count(*)::int n,count(*) filter(where waiting) pending,
 count(*) filter(where days between 0 and 7) recent,count(*) filter(where days between 8 and 30) stale,
 count(*) filter(where days>30) critical,count(*) filter(where days is null) missing from classified
), lines as (
 select array_agg(id order by pos) ids,string_agg(
 pos||'. *'||client||'* · #'||id||chr(10)||project||chr(10)||
 concat_ws(' · ',agenda,case when waiting then 'Aguardando registro do atendimento' end,
 case when days is null then 'Sem data válida' when days>7 then days||' dias sem registro' end)||chr(10)||
 case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
 then '💬 https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1')
 else 'Telefone indisponível ou inválido' end,chr(10)||chr(10) order by pos) body
 from priorities where pos<=10
)
select concat_ws(chr(10),'🧪 *TESTE | Andrade Ribeiro · Priscila*',
 'Central de Vendas AR · '||to_char(localnow,'DD/MM/YYYY HH24:MI')||' (Brasília)','',
 '📥 Carteira ativa — '||n,
 '🆕 Aguardando registro de atendimento — '||pending,
 '📅 Retornos e outras tarefas de hoje — '||(select count(*) from tasks where dt::date=localnow::date and kind='Tarefa'),
 '🏠 Visitas de hoje — '||(select count(*) from tasks where dt::date=localnow::date and kind='Visita'),'',
 '✅ Registro até 7 dias — '||recent,'🟡 De 8 a 30 dias — '||stale,'🔴 Mais de 30 dias — '||critical,
 '⚪ Sem data válida — '||missing,'',
 case when body is null then 'Sem prioridades para hoje.' else '🎯 *Prioridades de hoje · '||cardinality(ids)||' de '||(select count(*) from priorities)||'*' end,
 body,'','O prazo considera o último registro no CV, inclusive anotações. A lista alterna os casos antigos a cada dia.'),
 coalesce(ids,'{}'::bigint[]),n from report cross join lines
$$;

create function private.ar_daily_page(pos int) returns bigint language sql volatile
set search_path=pg_catalog,private as $$
 select net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
  params:=jsonb_build_object('idcorretor','318','limit','100','offset',pos::text),
  headers:=jsonb_build_object('email',cv_crm_email,'token',cv_crm_token,'Accept','application/json'),
  timeout_milliseconds:=30000)
 from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br'
$$;

create function private.ar_daily_tick(preview boolean default false) returns text language plpgsql
set search_path=pg_catalog,private as $$
declare
 localnow timestamp:=now() at time zone 'America/Sao_Paulo'; d date:=localnow::date;
 s ar_daily_run; r net._http_response; j jsonb; data jsonb:='[]'; rep record; i int; pos int;
 req bigint; total_expected int;
begin
 if not pg_try_advisory_xact_lock(193180815) then return 'busy';end if;
 if not exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19
 join public.hub_company_modules m using(id_empresa)
 where p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa'
 and c.enabled and not c.auto_send and c.instance='secretaria-andrade-ribeiro' and m.crm)
 or not exists(select from ar_cv_broker where broker=318 and manager_id=313 and label='Priscila')
 then return 'disabled';end if;
 select * into s from ar_daily_run where day=d for update;
 if s.sent_id is not null then
  if s.http is null then
   update ar_daily_run a set http=coalesce(h.status_code,0) from net._http_response h
   where a.day=d and h.id=a.sent_id;
  end if;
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
  select * into strict rep from ar_daily_summary(data,localnow);
  if length(rep.msg)>3900 then raise exception 'message too long';end if;
  select net.http_post(url:=t.base_url||'/send/text',
   headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
   body:=jsonb_build_object('number',p.destination,'text',rep.msg,'linkPreview',false),timeout_milliseconds:=20000)
   into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
   join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
   where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
   and p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';
  update ar_daily_run set total=total_expected,sent_id=req,sent_at=now(),highlights=rep.highlights,active=rep.active where day=d;
  return 'queued';
 exception when others then
  update ar_daily_run set error=case when sqlstate='P0001' then sqlerrm else sqlstate end where day=d;
  return 'failed';
 end;
end $$;
revoke all on function private.ar_daily_page(int),private.ar_daily_summary(jsonb,timestamp),private.ar_daily_tick(boolean)
 from public,anon,authenticated;
