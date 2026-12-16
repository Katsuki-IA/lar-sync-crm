-- Only the current confirmation prompt can accept a Uazapi thumbs-up.
alter table private.ar_dialog add column prompt_request bigint;
alter table private.ar_review add column prompt_request bigint;
CREATE OR REPLACE FUNCTION private.ar_review_send(msg text)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare req bigint;
begin
  select net.http_post(url:=t.base_url||'/send/text',
   headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
   body:=jsonb_build_object('number',p.destination,'text','🧪 *Priscila · simulação*'||chr(10)||msg,'linkPreview',false),timeout_milliseconds:=20000)
   into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
   join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
   where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
   and p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';

 return req;
end $function$;

create or replace function private.ar_review_say(msg text) returns void language plpgsql
set search_path=pg_catalog,private as $$
begin perform ar_review_send(msg);end $$;

create function private.ar_prompt(review_flow boolean,simulation boolean,msg text)
returns void language plpgsql set search_path=pg_catalog,private as $$
declare req bigint;
begin
 req:=case when simulation then ar_review_send(msg) else ar_say(msg) end;
 if review_flow then
  update ar_review set prompt_request=req where singleton and phase='confirm';
 else
  update ar_dialog set prompt_request=req where singleton and phase='confirm';
 end if;
 if not found or req is null then raise exception 'no pending confirmation';end if;
end $$;

CREATE OR REPLACE FUNCTION private.ar_preview(tok uuid, intent text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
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
 perform ar_prompt(false,false,'Posso registrar no TESTE SECRETÁRIA KATSUKI?'||chr(10)||chr(10)||d.feedback||chr(10)||chr(10)||
 coalesce('📅 Retorno em '||to_char(dt,'DD/MM/YYYY "às" HH24:MI')||' (Brasília).','📝 Apenas anotação, sem tarefa.')||
 chr(10)||'Reaja a esta mensagem com 👍 ou responda SIM, CORRIGIR ou CANCELAR em até 30 minutos.');
end $function$;

CREATE OR REPLACE FUNCTION private.ar_review_preview(tok uuid, result text, action text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare a ar_review; label text; followup text;
begin
 if not ar_review_enabled() then return;end if;
 select * into a from ar_review where ticket=tok and phase='think' and expires>now() for update;
 if not found then return;end if;
 label:=case result when 'interesse' then 'Demonstrou interesse' when 'analise' then 'Em avaliação'
 when 'sem_resposta' then 'Sem resposta' when 'recusa' then 'Sem interesse'
 when 'contato' then 'Contato realizado' when 'visita' then 'Visita realizada' end;
 followup:=case action when 'retorno' then 'Retomar contato' when 'material' then 'Enviar informações'
 when 'visita' then 'Combinar ou acompanhar visita' when 'nenhum' then 'Sem ação combinada' end;
 if result ~ '^erro_[0-9]{0,3}$' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,provider_error=result where singleton;
  perform ar_review_say('Não consegui consultar a IA agora. Tente mais tarde. Nada foi gravado no CV.');
  return;
 end if;
 update ar_review set provider_error=null where singleton;
 if action='retorno' and result is not null and result<>'recusa' then
  perform ar_booking_prepare(tok);return;
 end if;
 if a.test_booking then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_say('Não identifiquei um único retorno combinado. Reenvie o relato com o pedido de contato ou digite CANCELAR.');return;
 end if;
 if label is null or followup is null then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_review_say('Fiquei em dúvida sobre #'||a.lead||'. Conte o que aconteceu com esse cliente e se combinaram algum próximo passo.');
  return;
 end if;
 update ar_review set phase='confirm',expires=now()+interval '20 minutes',relato=null where singleton;
 perform ar_prompt(true,true,concat_ws(chr(10),'*Prévia do lead #'||a.lead||'*','📝 '||a.relato,
 'Situação relatada · '||label,'Próximo passo · '||followup,'',
 'Reaja a esta mensagem com 👍 ou digite SIM para confirmar a simulação, CORRIGIR ou CANCELAR. Nada será gravado ou agendado no CV.'));
end $function$;

CREATE OR REPLACE FUNCTION private.ar_booking_prepare(tok uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare a ar_review; f record; d date; t time; dt timestamp; localnow timestamp:=now() at time zone 'America/Sao_Paulo';
 note text; msg text; weekday text;
begin
 select * into a from ar_review where ticket=tok and phase='think' and expires>now() for update;
 if not found or not ar_review_enabled() then return;end if;
 select * into strict f from ar_when(a.relato,coalesce(a.reference_day,localnow::date));
 d:=coalesce(f.day_at,a.booking_day);t:=coalesce(f.time_at,a.booking_time);
 note:=coalesce(a.base_note,a.relato);
 if f.unclear or (a.base_note is not null and (
    (a.booking_day is not null and f.day_at is not null and a.booking_day<>f.day_at)
    or (a.booking_time is not null and f.time_at is not null and a.booking_time<>f.time_at)
    or ar_words(a.relato) ~ '\m(nao|cancelar|cancela|corrigir|outro|cliente|desisti)\M')) then
  d:=null;t:=null;msg:='Preciso de uma única data válida e um horário. Envie, por exemplo, amanhã às 15h. Para alterar o relato, digite CORRIGIR.';
 elsif d<localnow::date or d+t<=localnow then
  d:=null;t:=null;msg:='Esse horário já passou. Informe um dia e horário futuros.';
 elsif d is null and t is null then msg:='Para qual dia e horário devo preparar o retorno? Exemplo: sexta-feira às 15h.';
 elsif d is null then msg:='Para qual dia é o retorno das '||to_char(t,'HH24:MI')||'?';
 elsif t is null then msg:='Qual é o horário do retorno de '||to_char(d,'DD/MM/YYYY')||'? Use 15h ou três da tarde, por exemplo.';
 end if;
 dt:=d+t;
 if dt is not null then
  weekday:=(array['segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado','domingo'])[extract(isodow from d)::int];
  msg:=concat_ws(chr(10),'*Retorno · #'||a.lead||'*','📝 '||note,
    '📅 '||weekday||', '||to_char(dt,'DD/MM/YYYY "às" HH24:MI')||' (Brasília)',
    case when a.test_booking then 'Reaja a esta mensagem com 👍 ou digite SIM para gravar a anotação e criar a tarefa no CV apenas no teste #41074.'
     else 'Reaja a esta mensagem com 👍 ou digite SIM para confirmar a simulação. Nada será gravado no CV.' end,
    'Ou digite CORRIGIR ou CANCELAR. Válido por 20 minutos.');
 end if;
 update ar_review set phase=case when dt is null then 'ask' else 'confirm' end,
  base_note=note,booking_day=d,booking_time=t,due=dt,relato=null,expires=now()+interval '20 minutes',
  ticket=gen_random_uuid(),reference_day=null where singleton;
 if dt is not null then perform ar_prompt(true,not a.test_booking,msg);
 elsif a.test_booking then perform ar_say(msg);else perform ar_review_say(msg);end if;
end $function$;

create function private.ar_thumb(phone text,eid text,target text) returns boolean
language plpgsql set search_path=pg_catalog,private as $$
declare d ar_dialog; a ar_review; req bigint; response jsonb; dest text;
begin
 if not ar_review_enabled() or phone is null or eid is null or target is null
  or eid !~ '^[A-Za-z0-9_:-]{1,200}$' or target !~ '^[A-Za-z0-9_:-]{1,200}$' then return false;end if;
 select destination into strict dest from ar_pilot where enabled;
 select * into strict d from ar_dialog where singleton for update;
 if phone<>dest and phone is distinct from d.sender then return false;end if;
 if d.phase='confirm' and d.expires>now() then req:=d.prompt_request;
 elsif d.phase='done' then
  select * into a from ar_review where singleton and phase='confirm' and expires>now() for update;
  req:=a.prompt_request;
 end if;
 if req is null then return false;end if;
 select content::jsonb into response from net._http_response where id=req and status_code between 200 and 299;
 if response->>'fromMe' is distinct from 'true' or response->>'isGroup' is distinct from 'false'
  or not coalesce(response->>'chatid' in (dest||'@s.whatsapp.net',d.sender||'@s.whatsapp.net'),false)
  or not coalesce(target in (response->>'messageid',response->>'id'),false)
  or eid in (response->>'messageid',response->>'id') then return false;end if;
 return ar_answer(phone,eid,'sim');
end $$;
revoke all on function private.ar_thumb(text,text,text),private.ar_prompt(boolean,boolean,text),
 private.ar_review_send(text) from public,anon,authenticated;

do $$
declare fn text; anchor text:='if p_args->>''p_audio''=''true'' then';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='hub_secretary_call'
  and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,$hook$if p_args ? 'p_thumb_target' then
    perform private.ar_thumb(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_thumb_target');
    return jsonb_build_object('status','ignored_or_received');
   end if;
   $hook$||anchor);
end $$;
