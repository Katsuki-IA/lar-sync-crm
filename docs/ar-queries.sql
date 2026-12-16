-- Read-only AR pilot. Uses existing authenticated pilot sender checks and CV v1 reader.
create table private.ar_queries(
 id bigint generated always as identity primary key, asked timestamptz default now(),
 kind text not null, term text, page int not null default 0, requests bigint[],
 answered timestamptz, outbound bigint, error text
);
revoke all on private.ar_queries from public,anon,authenticated;
alter table private.ar_queries enable row level security;
create index ar_queries_waiting on private.ar_queries(id) where answered is null;

create function private.ar_words(s text) returns text language sql immutable strict as $$
 select trim(regexp_replace(translate(lower(s),'áàãâéêíóôõúçü','aaaaeeioooucu'),'[^a-z0-9]+',' ','g'))
$$;

create function private.ar_ask(body text, phase text) returns boolean
language plpgsql set search_path=pg_catalog,private as $$
declare q text:=ar_words(body); k text; term text; pg int:=0; prev ar_queries; proj text;
begin
 if q in ('sim','nao','cancelar','corrigir','iniciar 41074') or q like 'anotar %' then return false;end if;
 if q in ('menu','ajuda','consultas','menu carteira','opcoes') then k:='menu';
 elsif q in ('mais','proxima','proxima pagina','ver mais','mostrar mais') then
  select * into prev from ar_queries where asked>now()-interval '30 minutes' and error is null order by id desc limit 1;
  if found and prev.kind in ('stale','critical','new','visits','today_visits','returns','project','all') then
   k:=prev.kind;term:=prev.term;pg:=prev.page+1;
  else k:='menu';end if;
 elsif phase not in ('done','off') and q !~ '^(quais|qual|quem|quantos|quantas|como esta|me mostr[ae]|mostr[ae]|listar|ver|consultar|consulta|meus leads|minhas visitas|minha agenda|meu desempenho|meus retornos|minha carteira|leads parados|leads novos|visitas da semana|retornos de hoje|prioridades de hoje)( |$)'
 and q not in ('agenda','pendencias','carteira','resumo','desempenho','hoje') then return false;
 else
  select ar_words(name) into proj from (select distinct unnest(projects) name from ar_cv_portfolio
   where broker=318 and stage not in (3,6)) x where length(ar_words(name))>=3 and
   strpos(' '||q||' ',' '||ar_words(name)||' ')>0 order by length(name) desc limit 1;
  if proj is not null or q ~ '\m(harmony|bliss|campus|cuore|pinheirinho|new place)\M' then
   k:='project';term:=coalesce(proj,substring(q from '\m(harmony|bliss campus|bliss cuore|bliss|campus|cuore|new place|pinheirinho)\M'));
  elsif q ~ '\m(desempenho|indicadores|resumo|quantos leads|como esta minha carteira)\M' then k:='metrics';
  elsif q ~ '\m(visita|visitas)\M' then k:=case when q like '%hoje%' then 'today_visits' else 'visits' end;
  elsif q ~ '\m(empreendimento|projeto)\M' or q ~ 'leads (do|da) ' then k:='menu';
  elsif q ~ '\m(retornos?|ligar|ligacoes|tarefas?)\M' and q not like '%sem retorno%' then k:='returns';
  elsif q ~ '\m(30 dias|criticos)\M' then k:='critical';
  elsif q ~ '\m(parados?|atrasados?|esquecidos?|inativos?|sem registro|sem interacao|sem contato|sem retorno)\M' then k:='stale';
  elsif q ~ '\m(novos?|recebidos?|primeiro atendimento|chegaram)\M' then k:='new';
  elsif q ~ '\m(hoje|agenda|prioridades?|pendencias?|atender)\M' then k:='today';
  elsif q ~ '^(meus leads|minha carteira|carteira|leads|todos os leads|leads em aberto|listar leads|me mostra meus leads|quais sao meus leads|meus leads em aberto)$' then k:='all';
  elsif phase='done' then k:='menu';else return false;end if;
 end if;
 insert into ar_queries(kind,term,page) values(k,term,pg);
 return true;
end $$;

-- Only after the shared receiver validates the number and deduplicates the event.
do $$
declare fn text; anchor text:='if cmd=''iniciar 41074'' then';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_answer' and pronamespace='private'::regnamespace
 and position(anchor in prosrc)>0 and position('ar_ask(' in prosrc)=0;
 execute replace(fn,anchor,'if ar_ask(body,d.phase) then return true;end if; '||anchor);
end $$;

create function private.ar_query_text(data jsonb,k text,term text,pg int,localnow timestamp)
returns text language plpgsql stable set search_path=pg_catalog,private as $$
declare outmsg text; title text; head text:='🧪 *Priscila · Central de Vendas AR*'||chr(10);
begin
 if k='menu' then return head||$menu$*Consultas da carteira*
• Quem preciso atender hoje?
• Quais são meus leads novos?
• Quais estão parados?
• Mais de 30 dias
• Quem preciso ligar hoje?
• Minhas visitas da semana
• Leads do Harmony
• Minha carteira
• Meu desempenho

Envie *MAIS* para continuar uma lista ou *MENU* para ver estas opções. Consultas não alteram o CV.$menu$;end if;
 if k='today' then
  select replace(msg,'*TESTE | Andrade Ribeiro · Priscila*','*Prioridades | Priscila*') into outmsg from ar_daily_summary(data,localnow);
  return outmsg;
 end if;
 title:=case k when 'new' then 'Atribuições detectadas nas últimas 24h'
 when 'stale' then 'Mais de 7 dias sem registro' when 'critical' then 'Mais de 30 dias sem registro'
 when 'returns' then 'Retornos e outras tarefas de hoje'
 when 'visits' then 'Visitas de hoje até domingo' when 'today_visits' then 'Visitas de hoje'
 when 'project' then 'Empreendimento · '||upper(term) when 'all' then 'Carteira ativa' end;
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
), summary as (
 select b.*,case when last_seen<=localnow then localnow::date-last_seen::date end days,
 (select max(a.sent) at time zone 'America/Sao_Paulo' from ar_alert a where a.lead=b.id and a.broker=318 and a.request_id<>136188) assigned,
 (select min(dt) from tasks t where t.id=b.id and
    ((k='returns' and kind='Tarefa' and dt::date=localnow::date) or
     (k in ('visits','today_visits') and kind='Visita' and dt::date between localnow::date and
      localnow::date+case when k='visits' then 7-extract(isodow from localnow)::int else 0 end))) appointment,
 left(regexp_replace(l#>>'{situacao,nome}','[[:cntrl:]*_~]+',' ','g'),40) stage_label,
 case when k='project' then (select left(regexp_replace(e->>'nome','[[:cntrl:]*_~]+',' ','g'),40)
 from jsonb_array_elements(coalesce(nullif(l->'empreendimento','null'),'[]')) e
 where strpos(' '||ar_words(e->>'nome')||' ',' '||term||' ')>0 limit 1) end matched
 from base b
 ), filtered as (
 select *,row_number() over(order by appointment,case when k='new' then assigned end desc,days desc nulls last,id) pos
 from summary where k='all' or (k='project' and matched is not null) or (k='new' and assigned between localnow-interval '24 hours' and localnow)
 or (k='stale' and days>7) or (k='critical' and days>30) or appointment is not null
 ), lines as (
 select count(*) n,string_agg(pos||'. *'||client||'* · #'||id||chr(10)||
 coalesce(matched,project)||' · '||coalesce(stage_label,'')||chr(10)||
 case when appointment is not null then '📅 '||to_char(appointment,'DD/MM HH24:MI')
 when k='new' then 'Recebido em '||to_char(assigned,'DD/MM HH24:MI')
 when days is null then 'Sem data válida' else 'Último registro em '||to_char(last_seen,'DD/MM/YYYY')||' · '||days||' dia(s)' end||chr(10)||
 case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
 then '💬 https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1') else 'Telefone indisponível ou inválido' end,
 chr(10)||chr(10) order by pos) filter(where pos between pg*10+1 and pg*10+10) items from filtered
 )
 select head||case when k='metrics' then (select concat_ws(chr(10),'*Desempenho da carteira · '||to_char(localnow,'DD/MM')||'*',
 '📥 Ativos — '||count(*),'✅ Registro até 7 dias — '||count(*) filter(where days between 0 and 7),
 '🟡 De 8 a 30 dias — '||count(*) filter(where days between 8 and 30),
 '🔴 Mais de 30 dias — '||count(*) filter(where days>30),
 '⚪ Sem data válida — '||count(*) filter(where days is null),
 'Etapas atuais', (select string_agg(s||' — '||num,chr(10) order by num desc,s) from
 (select stage_label s,count(*) num from summary group by 1) h),
 'Os registros incluem anotações. Envie MENU para consultar os leads.') from summary)
 else concat_ws(chr(10),'*'||title||'* · '||n||' lead(s)',
 case when n=0 then 'Nenhum lead encontrado nesse filtro.' when items is null then 'Fim da lista.'
 else chr(10)||items end,
 case when n>(pg+1)*10 then chr(10)||'Envie *MAIS* para ver os próximos.' else 'Envie MENU para outras consultas.' end) end into outmsg from lines;
 return outmsg;
end $$;

-- Serialize requests; cache only pg_net request identifiers for two minutes.
create function private.ar_query_tick() returns text language plpgsql
set search_path=pg_catalog,private as $$
declare a ar_queries; data jsonb:='[]'; i int; n int; j jsonb; r net._http_response; msg text; req bigint; pages bigint[];
begin
 if not pg_try_advisory_xact_lock(193180917) then return 'busy';end if;
 if not exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19 join public.hub_company_modules m using(id_empresa)
 where p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa'
 and c.enabled and c.instance='secretaria-andrade-ribeiro' and not c.auto_send and m.crm)
 or not exists(select from ar_cv_broker where broker=318 and manager_id=313 and label='Priscila') then return 'disabled';end if;
 delete from ar_queries where asked<now()-interval '7 days';
 select * into a from ar_queries where answered is null order by id limit 1 for update;
 if not found then return 'idle';end if;
 if a.asked<now()-interval '4 minutes' then
  update ar_queries set answered=now(),error='expired' where id=a.id;return 'expired';end if;
 begin
  if a.kind<>'menu' then
   pages:=a.requests;
   if pages is null then
    select requests into pages from ar_queries where error is null and answered is not null and requests is not null
     and asked>now()-interval '2 minutes' order by id desc limit 1;
    if pages is null then
     select greatest(1,ceil(count(*)/100.0)::int) into n from ar_cv_portfolio where broker=318;
     if n>20 then raise exception 'size';end if;
     update ar_queries set requests=array(select ar_daily_page(g*100) from generate_series(0,n-1) g order by g) where id=a.id;
     return 'reading';
    end if;
   end if;
   for i in 1..cardinality(pages) loop
    select * into r from net._http_response where id=pages[i];
    if not found and a.asked>now()-interval '75 seconds' then return 'waiting';end if;
    if r.status_code is distinct from 200 then raise exception 'http';end if;
    j:=r.content::jsonb;
    if i=1 then n:=(j->>'total')::int;
     if n is null or n not between 0 and 2000 then raise exception 'size';end if;
     if n>cardinality(pages)*100 then
      update ar_queries set requests=pages||array(select ar_daily_page(g) from generate_series(cardinality(pages)*100,n-1,100) g order by g)
       where id=a.id;return 'paging';end if;
    end if;
    if (j->>'codigo')::int is distinct from 200 or (j->>'offset')::int is distinct from (i-1)*100
     or (j->>'total')::int is distinct from n or jsonb_array_length(coalesce(nullif(j->'leads','null'),'[]')) is distinct from least(100,n-(i-1)*100)
     then raise exception 'incomplete';end if;
    data:=data||coalesce(nullif(j->'leads','null'),'[]');
    exit when jsonb_array_length(data)=n;
   end loop;
   if jsonb_array_length(data)<>n or (select count(distinct (l->>'idlead')::bigint) from jsonb_array_elements(data) l
     where l#>>'{corretor,id}'='318' and (l#>>'{situacao,id}')::int>0 and (l->>'idlead')::bigint>0)<>n then raise exception 'scope';end if;
  end if;
  msg:=ar_query_text(data,a.kind,a.term,a.page,now() at time zone 'America/Sao_Paulo');
  if msg is null or length(msg)>3900 then raise exception 'format';end if;
 exception when others then
  a.error:=case when sqlstate='P0001' then sqlerrm else sqlstate end;
  msg:='Não consegui conferir a carteira completa da Priscila agora. Tente novamente em alguns minutos.';
 end;
 if exists(select from ar_dialog where phase='confirm' and expires>now()) then
  msg:=msg||chr(10)||'A confirmação do teste #41074 continua pendente.';
 end if;
 select net.http_post(url:=t.base_url||'/send/text',headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
  body:=jsonb_build_object('number',p.destination,'text',msg,'linkPreview',false),timeout_milliseconds:=20000)
 into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
 join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p where t.id_empresa=19
 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send and p.enabled
 and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';
 update ar_queries set answered=now(),outbound=req,error=a.error where id=a.id;
 return 'sent';
end $$;
revoke all on function private.ar_query_tick(),private.ar_ask(text,text),private.ar_query_text(jsonb,text,text,int,timestamp),private.ar_words(text)
 from public,anon,authenticated;
