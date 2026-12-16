-- AR 19. Read-only stage discovery. No transition endpoint is called.
create function private.ar_stage_text(current_id int,flow jsonb) returns text
language plpgsql immutable set search_path=pg_catalog as $$
declare current_label text; options text; n int;
begin
 if jsonb_typeof(flow) is distinct from 'array' or jsonb_array_length(flow) not between 1 and 150
   or exists(select from jsonb_array_elements(flow) s where coalesce(s->>'idsituacao','') !~ '^[1-9][0-9]{0,8}$'
    or jsonb_typeof(s->'disponivel') is distinct from 'boolean' or nullif(trim(s->>'nome'),'') is null)
   then raise exception 'invalid workflow';end if;
 with stages as (
  select (s->>'idsituacao')::int id,left(regexp_replace(s->>'nome','[[:cntrl:]*_~]+',' ','g'),75) label,
    s->'disponivel'='true'::jsonb allowed, s#>>'{flags,cancelada}'='S' discard
  from jsonb_array_elements(flow) s
 )
 select count(distinct id),max(label) filter(where id=current_id),
  string_agg('• '||label||case when discard then ' (exige motivo)' else '' end,chr(10)
    order by coalesce(discard,false),id) filter(where allowed and id<>current_id)
 into n,current_label,options from stages;
 if n<>jsonb_array_length(flow) or current_label is null then raise exception 'unknown workflow';end if;
 return concat_ws(chr(10),'🧪 *Andrade Ribeiro · teste #41074*','Etapa atual · '||current_label,'',
   'Próximas etapas indicadas pelo CV',coalesce(options,'Nenhuma opção disponível.'),'',
   'Somente consulta. A etapa do lead não foi alterada.');
end $$;

create function private.ar_stage_tick(a private.ar_queries) returns text
language plpgsql set search_path=pg_catalog,private as $$
declare req bigint; stage int; l jsonb; j jsonb; r net._http_response; msg text; cv public.credentials;
begin
 if a.kind is distinct from 'stages' or not ar_review_enabled() then return 'disabled';end if;
 begin
  select * into strict cv from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
  if a.requests is null then
   req:=net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',
    headers:=jsonb_build_object('email',cv.cv_crm_email,'token',cv.cv_crm_token,'Accept','application/json'),
    params:='{"idlead":"41074","limit":"1"}',timeout_milliseconds:=20000);
   update ar_queries set requests=array[req] where id=a.id;return 'lead';
  end if;
  select * into r from net._http_response where id=a.requests[cardinality(a.requests)];
  if not found and a.asked>now()-interval '100 seconds' then return 'waiting';end if;
  if r.status_code is distinct from 200 then raise exception 'unavailable';end if;
  j:=r.content::jsonb;
  if cardinality(a.requests)=1 then
   l:=j#>'{leads,0}';
   if j->>'total' is distinct from '1' or l->>'idlead' is distinct from '41074'
     or l->>'nome' is distinct from 'TESTE SECRETÁRIA KATSUKI' or l#>>'{gestor,id}' is distinct from '117'
     or l#>>'{corretor,id}' is not null or lower(l->>'email') is distinct from lower(cv.cv_crm_email)
     or l->>'telefone' is distinct from '+'||(select destination from ar_pilot)
     or coalesce(l#>>'{situacao,id}','') !~ '^[1-9][0-9]{0,8}$' then raise exception 'scope';end if;
   stage:=(l#>>'{situacao,id}')::int;
   req:=net.http_get(url:='https://ar.cvcrm.com.br/api/v1/configuracoes/workflows/leads/'||stage,
    headers:=jsonb_build_object('email',cv.cv_crm_email,'token',cv.cv_crm_token,'Accept','application/json'),
    timeout_milliseconds:=20000);
   update ar_queries set requests=array_append(a.requests,req),term=stage::text where id=a.id;
   return 'workflow';
  end if;
  msg:=ar_stage_text(a.term::int,j);
  if length(msg)>3900 then raise exception 'length';end if;
 exception when others then
  a.error:=case when sqlstate='P0001' then sqlerrm else sqlstate end;
  msg:='Não consegui conferir as etapas do teste #41074. Tente novamente em alguns minutos.';
 end;
 req:=ar_review_send(msg);
 update ar_queries set requests=null,answered=now(),outbound=req,error=a.error where id=a.id;
 return 'sent';
end $$;
revoke all on function private.ar_stage_tick(private.ar_queries),private.ar_stage_text(int,jsonb) from public,anon,authenticated;

do $$
declare fn text; anchor text;
begin
 anchor:='if ar_task_input(body,spoken,received) then';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_turn' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,$route$if q ~ '^(etapas do teste|etapas (do lead )?41074|qual (a |e a )?etapa (do teste|do lead 41074)|quais (sao )?(as )?(proximas )?etapas (do teste|do lead 41074))$' then
  insert into ar_queries(kind) values('stages');return;
 end if;
 $route$||anchor);
 anchor:='if a.kind<>''menu'' then';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_query_tick' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'if a.kind=''stages'' then return ar_stage_tick(a);end if; '||anchor);
end $$;
