-- Private, single-lead pilot. The receiver is disabled until explicitly started.
create table private.ar_dialog(
 singleton boolean primary key default true check(singleton),
 phase text not null default 'off', expires timestamptz, feedback text, due timestamp,
 ticket uuid, request_id bigint, changed timestamptz default now(), note_id bigint, task_id bigint,
 outbound bigint, last_error text, sender text
);
insert into private.ar_dialog default values;
create table private.ar_dialog_seen(id text primary key, received timestamptz default now());
revoke all on private.ar_dialog,private.ar_dialog_seen from public,anon,authenticated;
alter table private.ar_dialog enable row level security;
alter table private.ar_dialog_seen enable row level security;

create function private.ar_say(msg text) returns bigint language plpgsql
set search_path=pg_catalog,private as $$
declare req bigint;
begin
 select net.http_post(url:=t.base_url||'/send/text',
 headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
 body:=jsonb_build_object('number',p.destination,'text','🧪 *Secretária AR · teste #41074*'||chr(10)||msg,'linkPreview',false),
 timeout_milliseconds:=20000) into strict req
 from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
 join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
 where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
 and p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';
 update ar_dialog set outbound=req where singleton = true;
 return req;
end $$;

create function private.ar_answer(phone text, eid text, body text) returns boolean language plpgsql
set search_path=pg_catalog,private as $$
declare d ar_dialog; cmd text:=lower(trim(body));
begin
 if not exists(select from ar_pilot where enabled and md5(destination)='39cc167081477904995fa08adf70d4fa'
 and (phone=destination or phone=(select sender from ar_dialog))) or eid is null or length(eid) not between 1 and 200
 or body is null or length(body)>500 or cmd='' then return false;end if;
 select * into strict d from ar_dialog for update;
 if d.phase='off' then return false;end if;
 insert into ar_dialog_seen values(eid,now()) on conflict do nothing;
 if not found then return true;end if;
 if d.phase in ('read','write','verify','review') then return true; end if;
 if cmd='iniciar 41074' then
  update ar_dialog set phase='ask',expires=now()+interval '2 hours',feedback=null,ticket=null,due=null,last_error=null where singleton = true;
  perform ar_say('Como foi o atendimento do TESTE SECRETÁRIA KATSUKI? Se precisar de retorno, informe hoje ou amanhã e a hora, por exemplo, amanhã às 15h. Para sair, responda CANCELAR.');
 elsif d.expires is null or d.expires<now() or d.phase='done' then return true;
 elsif cmd in ('cancelar','não','nao') then
  update ar_dialog set phase='done',ticket=null,feedback=null,due=null where singleton = true;
  perform ar_say('Cancelado. Nada foi gravado. Para recomeçar, envie INICIAR 41074.');
 elsif d.phase='confirm' and cmd='sim' then
  if d.due is not null and d.due<=now() at time zone 'America/Sao_Paulo' then
   update ar_dialog set phase='ask',ticket=null where singleton = true;
   perform ar_say('O horário passou. Envie novamente o relato com um horário futuro.');return true;
  end if;
  update ar_dialog set phase='read',request_id=null,changed=now() where singleton = true;
 elsif d.phase='confirm' and cmd='corrigir' then
  update ar_dialog set phase='ask',ticket=null where singleton = true;
  perform ar_say('Envie o relato completo corrigido, incluindo o horário se houver retorno.');
 elsif d.phase='confirm' then
  perform ar_say('Responda SIM para gravar, CORRIGIR para refazer ou CANCELAR para sair.');
 elsif d.phase='ask' and cmd not in ('sim','corrigir') then
  update ar_dialog set phase='queue',feedback=trim(body),ticket=gen_random_uuid(),due=null,
   changed=now(),note_id=null,task_id=null,request_id=null where singleton = true;
 end if;
 return true;
end $$;

create function private.ar_preview(tok uuid, intent text) returns void language plpgsql
set search_path=pg_catalog,private as $$
declare d ar_dialog; f text; m text[]; dt timestamp; localnow timestamp:=now() at time zone 'America/Sao_Paulo';
begin
 select * into d from ar_dialog where phase='thinking' and ticket=tok and expires>now() for update;
 if not found then return;end if;
 f:=lower(d.feedback);
 m:=regexp_match(f,'\m(amanh[ãa]|hoje)\s+(?:(?:às|as|a|pelas)\s+)?([01]?[0-9]|2[0-3])(?:(?:h|:)([0-5][0-9])?| horas?)?\M');
 if intent='retorno' and m is not null and regexp_count(f,'\m(amanh[ãa]|hoje)\M')=1
 and regexp_count(f,'\m[0-9]{1,2}(h|:| horas?)')<=1 and f !~ ':[^0-9]|:[0-9]\M|:\s*$' then
  dt:=(localnow::date+case when m[1]='hoje' then 0 else 1 end)+make_time(m[2]::int,coalesce(m[3]::int,0),0);
 end if;
 if intent='nota' and f ~ '\m(hoje|amanh[ãa]|retorno|retornar|ligar|agendar|visita|[0-9]+h)\M' then intent:='duvida';end if;
 if intent='simples' then intent:='nota';end if;
 if intent is null or intent not in ('nota','retorno') or (intent='retorno' and (dt is null or dt<=localnow)) then
  update ar_dialog set phase='ask',ticket=null where singleton = true;
  perform ar_say('Nada foi gravado. Envie o relato com um único retorno, como “ligar amanhã às 15h”, ou comece com “Anotar:” para salvar só o texto.');return;
 end if;
 update ar_dialog set phase='confirm',due=dt,expires=now()+interval '30 minutes',changed=now() where singleton = true;
 perform ar_say('Posso registrar no TESTE SECRETÁRIA KATSUKI?'||chr(10)||chr(10)||d.feedback||chr(10)||chr(10)||
 coalesce('📅 Retorno em '||to_char(dt,'DD/MM/YYYY "às" HH24:MI')||' (Brasília).','📝 Apenas anotação, sem tarefa.')||
 chr(10)||'Responda SIM, CORRIGIR ou CANCELAR em até 30 minutos.');
end $$;

create function private.ar_dialog_tick() returns table(token uuid, relato text) language plpgsql
set search_path=pg_catalog,private as $$
declare d ar_dialog; r net._http_response; j jsonb; l jsonb; req bigint; marker text; item jsonb;
 nid bigint; tid bigint; cv public.credentials; base text:='https://ar.cvcrm.com.br/api/v1/comercial/leads'; hdr jsonb;
begin
 if not pg_try_advisory_xact_lock(1941074) or not exists(select from ar_pilot where enabled and md5(destination)='39cc167081477904995fa08adf70d4fa')
 or not exists(select from public.hub_company_modules where id_empresa=19 and crm)
 or not exists(select from public.hub_whatsapp_channels where id_empresa=19 and enabled and not auto_send and instance='secretaria-andrade-ribeiro') then return;end if;
 select * into strict d from ar_dialog for update;
 if d.phase in ('off','done','review') then return;end if;
 if d.phase in ('ask','queue','thinking','confirm') and d.expires<now() then
  update ar_dialog set phase='done',feedback=null,ticket=null where singleton = true;return;end if;
 if d.phase='queue' then
  update ar_dialog set phase='thinking',changed=now() where singleton = true;
  if lower(d.feedback) like 'anotar:%' then perform ar_preview(d.ticket,'simples');return;end if;
  return query select d.ticket,d.feedback;return;
 elsif d.phase='thinking' and d.changed<now()-interval '90 seconds' then
  perform ar_preview(d.ticket,'duvida');return;
 elsif d.phase not in ('read','write','verify') then return;end if;
 marker:='[Teste AR '||d.ticket::text||']';
 begin
  select * into strict cv from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
  hdr:=jsonb_build_object('email',cv.cv_crm_email,'token',cv.cv_crm_token,'Content-Type','application/json','origemcv','true');
  if d.request_id is not null then
   select * into r from net._http_response where id=d.request_id;
   if not found and d.changed>now()-interval '90 seconds' then return;end if;
   if r.status_code is distinct from 200 then raise exception 'http';end if;
   j:=r.content::jsonb;
   if d.phase='write' then
    if j->>'id' is distinct from '41074' or j->>'sucesso' is distinct from 'true' then raise exception 'write';end if;
   else
    l:=j#>'{leads,0}';
    if j->>'total' is distinct from '1' or l->>'idlead' is distinct from '41074'
     or l->>'nome' is distinct from 'TESTE SECRETÁRIA KATSUKI'
     or lower(l->>'email') is distinct from lower(cv.cv_crm_email)
     or l->>'telefone' is distinct from '+'||(select destination from ar_pilot)
     or l#>>'{gestor,id}' is distinct from '117' or l#>>'{corretor,id}' is not null
     or l#>>'{situacao,id}' is distinct from '1' then raise exception 'identity';end if;
    select (i->>'id')::bigint into nid from jsonb_array_elements(l->'interacao') i where starts_with(i->>'descricao',marker);
    select (t->>'id')::bigint into tid from jsonb_array_elements(l->'tarefa') t
     where t->>'nome'=marker||' Retorno' and (t->>'data')::timestamp=d.due;
    if d.phase='verify' or nid is not null or tid is not null then
     if nid is null or (d.due is not null and tid is null) then raise exception 'verify';end if;
     update ar_dialog set phase='done',note_id=nid,task_id=tid,feedback=null,changed=now() where singleton = true;
     perform ar_say('✅ Anotação #'||nid||' conferida no CV.'||coalesce(chr(10)||'📅 Retorno #'||tid||' em '||to_char(d.due,'DD/MM/YYYY HH24:MI')||'.','')||chr(10)||'Para novo teste, envie INICIAR 41074.');
     return;
    end if;
    if d.changed<now()-interval '5 minutes' or d.due<=now() at time zone 'America/Sao_Paulo' then raise exception 'expired';end if;
    item:=jsonb_build_object('tipo','A','descricao',marker||' '||d.feedback);
    if d.due is not null then
     item:=item||jsonb_build_object('tarefa',jsonb_build_object('nome',marker||' Retorno','data',to_char(d.due,'YYYY-MM-DD HH24:MI:SS'),
       'situacao','P','prioridade','N','tipo_responsavel','G','idresponsavel',117,'lembrete_tarefa','N'));
    end if;
    req:=net.http_post(url:=base,headers:=hdr,body:=jsonb_build_object('idlead',41074,'nome',l->>'nome',
     'email',l->>'email','telefone',right(l->>'telefone',11),'permitir_alteracao',true,'interacoes',jsonb_build_array(item)),timeout_milliseconds:=25000);
    update ar_dialog set phase='write',request_id=req,changed=now() where singleton = true;return;
   end if;
  end if;
  if d.phase='read' and d.changed<now()-interval '5 minutes' then raise exception 'expired';end if;
  req:=net.http_get(url:=base,headers:=hdr,params:='{"idlead":"41074","limit":"1"}',timeout_milliseconds:=25000);
  update ar_dialog set phase=case when d.phase='write' then 'verify' else 'read' end,request_id=req,changed=now() where singleton = true;
 exception when others then
  update ar_dialog set phase='review',last_error=case when sqlstate='P0001' then sqlerrm else sqlstate end where singleton = true;
  perform ar_say('Não consegui confirmar a operação. Confira a ficha antes de repetir. O teste está pausado.');
 end;
end $$;
revoke all on function private.ar_dialog_tick(),private.ar_answer(text,text,text),private.ar_preview(uuid,text),private.ar_say(text) from public,anon,authenticated;

-- Preserve the Hub handler and intercept only authenticated pilot messages.
do $$
declare olddef text; needle text:='return private.hub_receive_whatsapp(config->>''instance''';
begin
 select pg_get_functiondef(oid) into strict olddef from pg_proc where pronamespace='private'::regnamespace and proname='hub_secretary_call';
 if position(needle in olddef)=0 or position('private.ar_answer' in olddef)>0 then raise exception 'unexpected receiver';end if;
 execute replace(olddef,needle,$hook$if config->>'instance'='secretaria-andrade-ribeiro' and config->>'company'='19' then
   if private.ar_answer(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_body') then
    return jsonb_build_object('status','accepted');
   end if;
  end if;
  $hook$||needle);
end $$;
