-- Pilot 9085 simulates broker 318. Keep tracking transfers to other owners.
do $scope$
declare fn text;
begin
 if not exists(select from private.ar_cv_broker where broker=318 and label='Priscila')
 or exists(select from ar317.ar_pilot where enabled) then raise exception 'check pilot scope'; end if;
 fn:=pg_get_functiondef('private.ar_process()'::regprocedure);
 if strpos(fn,'if who is not null and b is distinct from old_b')=0 then raise exception 'unexpected assignment'; end if;
 execute replace(fn,'if who is not null and b is distinct from old_b',
   'if b=318 and who is not null and b is distinct from old_b');
 fn:=pg_get_functiondef('private.ar_first_tick()'::regprocedure);
 if strpos(fn,'if who is null or w.lead=41074')=0 then raise exception 'unexpected reminder'; end if;
 execute replace(fn,'if who is null or w.lead=41074',
   'if w.broker is distinct from 318 or who is null or w.lead=41074');
 update private.ar_first_watch set outcome='outside_pilot',finished=now(),read_id=null
 where outcome is null and broker is distinct from 318;
end $scope$;

-- One daily report, including the five longest overdue cases across stages.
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
 select *,row_number() over(order by days desc,id) idx from classified where days>30
 order by days desc,id limit 5
), top_five as (
 select array_agg(id order by idx) ids,string_agg(
 idx||'. *'||private.ar_display_name(client)||'* · #'||id||chr(10)||label||' · '||days||' dias sem registro'||chr(10)||
 case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
 then 'https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1')
 else 'Telefone indisponível ou inválido no CV.' end,chr(10)||chr(10) order by idx) contacts
 from priorities
)
select concat_ws(chr(10),

 '*Resumo diário | Andrade Ribeiro*','Central de Vendas AR · '||to_char(localnow,'DD/MM/YYYY'),'',
 'Olá, Priscila! Aqui é a Secretária com o resumo da sua carteira.','',
 'Carteira ativa: '||n,'Registro há até 7 dias: '||recent,'De 8 a 30 dias: '||stale,
 'Mais de 30 dias: '||critical,'Sem data válida: '||missing,'',
 case when n>0 then '*Etapas atuais*'||chr(10)||stages.body||chr(10) end,
 'Fora da carteira ativa, '||(select count(*) from base where stage=6)||' em Venda realizada e '||
 (select count(*) from base where stage=3)||' em Descartado.','',
 case when critical=0 then 'Nenhum caso com mais de 30 dias sem registro.'
 else 'Prioridade de hoje: revisar '||case when critical=1 then 'o único caso' else 'os '||critical||' casos' end||
 ' com mais de 30 dias sem registro.'||chr(10) end,
 contacts,
 case when critical>5 then chr(10)||case when critical=6 then 'Ainda resta 1 lead.'
 else 'Ainda restam outros '||(critical-5)||' leads.' end||' Acesse o CRM para conferir.' end
 ),coalesce(ids,'{}'::bigint[]),n
from report cross join stages cross join top_five
$$;
-- The paused second pilot uses the same report layout.
do $mirror$
declare fn text:=pg_get_functiondef('private.ar_daily_summary(jsonb,timestamp)'::regprocedure);
begin
 execute replace(replace(replace(fn,'private.ar_daily_summary','ar317.ar_daily_summary'),
  '''318''','''317'''),'Priscila','Gabriela');
end $mirror$;
