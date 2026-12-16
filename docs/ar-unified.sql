-- AR 19 only. Reuse the existing authenticated receiver, Jev worker and test-only CV writer.
alter table private.ar_review add column origin text not null default 'portfolio',
 add column source_req bigint, add column task_ref text, add column options bigint[],
 add column held text, add constraint ar_unified_test_scope check(
 (origin not in ('agenda','test') or (lead=41074 and test_booking))
 and (task_ref is null or origin='agenda'));

create table private.ar_voice(
 singleton boolean primary key default true check(singleton), tok uuid default gen_random_uuid(),
 prior uuid, reply_id text, req bigint not null, started timestamptz default now(),
 transcribing boolean not null default false
);
alter table private.ar_voice enable row level security;
revoke all on private.ar_voice from public,anon,authenticated;

-- Resolve references against sends from this pilot, never against quoted text.
create function private.ar_is_reply(req bigint, ref text) returns boolean
language sql stable strict set search_path=pg_catalog,private as $$
 select exists(select from net._http_response h cross join ar_dialog d cross join ar_pilot p
 where h.id=req and h.status_code between 200 and 299 and p.enabled
 and case when h.id=req then h.content::jsonb->>'fromMe'='true'
 and h.content::jsonb->>'isGroup'='false'
 and h.content::jsonb->>'chatid' in (p.destination||'@s.whatsapp.net',d.sender||'@s.whatsapp.net')
 and ref in (h.content::jsonb->>'id',h.content::jsonb->>'messageid') else false end)
$$;

create function private.ar_sources() returns table(req bigint,ids bigint[],sent_at timestamptz)
language sql stable set search_path=pg_catalog,private as $$
 select a.request_id,array[a.lead],a.sent from ar_alert a join ar_owner o using(lead,broker)
 where a.sent>now()-interval '24 hours' and (a.status between 200 and 299 or (a.status is null and exists(select from net._http_response where id=a.request_id and status_code=200)))
 union all select f.request_id,array[w.lead],f.queued from ar_first_log f
 join ar_first_watch w using(assignment) join ar_owner o using(lead,broker)
 where f.queued>now()-interval '24 hours' and (f.http between 200 and 299 or (f.http is null and exists(select from net._http_response where id=f.request_id and status_code=200)))
 union all select s.sent_id,s.highlights,s.sent_at from ar_stale_run s
 where s.sent_at>now()-interval '24 hours' and s.http between 200 and 299
 union all select d.sent_id,d.highlights,d.sent_at from ar_daily_run d
 where d.sent_at>now()-interval '24 hours' and d.http between 200 and 299
$$;

create function private.ar_turn(body text, ref text, spoken boolean, received timestamptz)
returns void language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; q text:=ar_words(body); src bigint; ids bigint[]; pick bigint; pos int;
 detail text:=trim(body); target text; pending text;
begin
 delete from ar_review where expires<=now();
 select * into a from ar_review where singleton for update;
 if q is null or q='' then return;end if;
 if spoken and q in ('sim','confirmar','confirmo','ok','pode gravar') then
  perform ar_review_say('Para confirmar, reaja com 👍 na prévia ou digite SIM.');return;
 end if;
 if ref is not null and q='sim' and not coalesce(ar_is_reply(a.prompt_request,ref),false) then
  perform ar_review_say('Essa não é a prévia atual. Confira a mensagem antes de confirmar.');return;
 end if;
 if ref is not null and q in ('nao','cancelar','corrigir') and not
  (coalesce(ar_is_reply(a.prompt_request,ref),false) or coalesce(ar_is_reply(a.source_req,ref),false)) then
  perform ar_review_say('A mensagem citada não corresponde ao atendimento atual.');return;
 end if;
 if q in ('sim','nao','cancelar','corrigir') then
  if a.lead is not null then perform ar_review_input(q);
  else perform ar_review_say('Não há confirmação pendente.');end if;
  return;
 end if;
 if not spoken and q in ('agendar 41074','iniciar 41074') then
  if a.lead is not null then perform ar_review_say('Existe um atendimento em andamento. Envie CANCELAR antes de trocar.');return;end if;
  if q='agendar 41074' then perform ar_review_input(q);
  else
   insert into ar_review(lead,phase,test_booking,origin) values(41074,'ask',true,'test');
   perform ar_say('Como foi o contato? Envie texto ou áudio. Se combinaram retorno, diga o dia e a hora. Só gravo após sua confirmação.');
  end if;return;
 end if;
 if (a.base_note is null or q<>'hoje') and ar_ask(regexp_replace(q,
  '^(oi |ola |bom dia |boa tarde |boa noite )?(secretaria )?(por favor )?(voce pode |pode |consegue )?(me dizer |me diga |me diz |me fala |me falar |me informa |me informar )?', ''),'ask') then return;end if;
 if a.phase='confirm' then
  perform ar_review_say('Há uma prévia pendente para #'||a.lead||'. Use CORRIGIR, CANCELAR ou confirme na própria prévia.');return;
 elsif a.phase is not null and a.phase<>'ask' then
  perform ar_review_say('Estou processando o relato anterior. Aguarde ou digite CORRIGIR.');return;
 end if;

 if ref is not null then
  select s.req,s.ids into src,ids from ar_sources() s where ar_is_reply(s.req,ref) limit 1;
  if src is null and not coalesce(ar_is_reply(a.source_req,ref),false) then
   perform ar_review_say('Não reconheci a mensagem citada. Responda ao aviso mais recente ou informe o número do lead.');return;
  end if;
  if a.lead>0 and src is not null and not coalesce(a.lead=any(ids),false) then
   perform ar_review_say('Ainda estamos no lead #'||a.lead||'. Digite CANCELAR antes de responder a outro alerta.');return;
  end if;
 end if;
 target:=substring(lower(body) from '(?:#|\mlead[[:space:]]+|\mfeedback[[:space:]]+|\mrelato[[:space:]]+|\mrevisar[[:space:]]+)([0-9]{4,12})\M');
 if regexp_count(lower(body),'(?:#|\mlead[[:space:]]+)[0-9]{4,12}\M')>1 then
  perform ar_review_say('Envie o relato de um cliente por vez.');return;
 end if;
 if q ~ '^[0-9]{4,12}$' and a.base_note is null then target:=q;end if;
 if a.lead>0 then
  if target is not null and target::bigint<>a.lead then
   perform ar_review_say('Esse número difere do lead atual. Cancele antes de trocar de cliente.');return;
  end if;
  if a.base_note is null and q ~ '^(feedback|relato|revisar) [0-9]+$' then
   perform ar_review_say('Estamos no lead #'||a.lead||'. Envie o relato ou CANCELAR.');return;
  end if;
  if q like 'anotar %' and a.origin in ('test','agenda') then
   update ar_review set phase='confirm',base_note=detail,due=null,expires=now()+interval '20 minutes',ticket=gen_random_uuid() where singleton;
   perform ar_prompt(true,false,concat_ws(chr(10),a.task_ref,detail,'Somente anotação em #41074. Reaja com 👍 ou digite SIM, CORRIGIR ou CANCELAR.'));return;
  end if;
  update ar_review set phase='queue',relato=detail,changed=now(),ticket=gen_random_uuid(),
   reference_day=(received at time zone 'America/Sao_Paulo')::date where singleton;
  return;
 end if;
 if a.options is not null then
  if src is not null and a.source_req is distinct from src then
   perform ar_review_say('Escolha um dos leads anteriores ou digite CANCELAR antes de trocar.');return;
  end if;
  ids:=a.options;src:=a.source_req;pending:=a.held;
 end if;
 pos:=case
  when q ~ '^(feedback |relato |revisar |o |a |numero |lead )?([1-9]|10)$' then substring(q from '[0-9]+$')::int
  when q ~ '^(o |a |do |da |sobre o |sobre a )?(primeir[oa]|um|uma)( |$)' then 1
  when q ~ '^(o |a |do |da |sobre o |sobre a )?(segund[oa]|dois|duas)( |$)' then 2
  when q ~ '^(o |a |do |da |sobre o |sobre a )?(terceir[oa]|tres)( |$)' then 3 end;
 if pos is not null and ids is null and target is null and (q ~ '^[0-9]+$' or q ~ '^(feedback|relato|revisar) ') then
  select highlights,sent_id into ids,src from ar_stale_run where sent_at>now()-interval '24 hours'
   and http between 200 and 299 order by day desc limit 1;
 end if;
 if target is not null then
  if ids is null then select s.ids,s.req into ids,src from ar_sources() s
   where target::bigint=any(s.ids) order by s.sent_at desc limit 1;end if;
  if coalesce(target::bigint=any(ids),false) then pick:=target::bigint;end if;
 elsif pos is not null then pick:=ids[pos];
 elsif cardinality(ids)=1 then pick:=ids[1];
 elsif ids is null then
  -- Only a single recent context can be inferred without a direct reply.
  select array_agg(distinct id order by id) into ids from ar_sources() s cross join lateral unnest(s.ids) id
    where s.sent_at between received-interval '15 minutes' and received;
  if cardinality(ids)=1 then pick:=ids[1];end if;
 end if;
 if pick is null then
  if cardinality(ids) between 2 and 10 then
   if a.lead is null then
    insert into ar_review(lead,phase,options,source_req,held,reference_day)
     values(0,'ask',ids,src,case when target is null and pos is null then detail end,(received at time zone 'America/Sao_Paulo')::date);
   end if;
   perform ar_review_say('De qual lead você está falando? Escolha a posição ou o número do lead.'||chr(10)||
    (select string_agg(ord||'. #'||id,chr(10) order by ord) from unnest(ids) with ordinality x(id,ord)));
  elsif target is null and pos is null and ref is null and ar_ask(body,'done') then return;
  else perform ar_review_say('Responda diretamente ao aviso ou indique um lead dos últimos alertas.');end if;
  return;
 end if;
 if not exists(select from ar_sources() s where pick=any(s.ids) and (src is null or src=s.req)) then
  perform ar_review_say('Esse aviso não está mais disponível. Confira a carteira atual.');return;
 end if;
 if q ~ '^(feedback |relato |revisar |o |a |numero |lead |do |da )?([0-9]+|primeir[oa]|segund[oa]|terceir[oa]|um|uma|dois|duas|tres)$' then detail:=pending;end if;
 delete from ar_review where singleton;
 insert into ar_review(lead,phase,source_req,relato,reference_day)
 values(pick,case when detail is null then 'ask' else 'queue' end,src,detail,
 case when pending is not null and detail=pending then a.reference_day else (received at time zone 'America/Sao_Paulo')::date end);
 if detail is null then perform ar_review_say('Lead #'||pick||' · Como foi o contato? Envie um texto ou áudio.');end if;
end $$;
create function private.ar_inbox(phone text,eid text,body text,voice text,ref text)
returns boolean language plpgsql set search_path=pg_catalog,private as $$
declare d ar_dialog; req bigint; prior uuid;
begin
 if not ar_review_enabled() or not exists(select from ar_pilot where enabled and
 (phone=destination or phone=(select sender from ar_dialog))) or eid is null or length(eid) not between 1 and 200 then return false;end if;
 select * into strict d from ar_dialog for update;
 if d.phase<>'done' then return false;end if;
 if voice is not null and (voice<>eid or voice !~ '^[A-Za-z0-9_:-]{1,200}$') then return true;end if;
 if voice is null and (body is null or length(trim(body)) not between 1 and 500) then return false;end if;
 insert into ar_dialog_seen values(eid,now()) on conflict do nothing;
 if not found then return true;end if;
 delete from ar_review where expires<=now();
 delete from ar_voice where started<now()-interval '2 minutes';
 if voice is null then
  if ar_words(body) in ('cancelar','corrigir','nao') then delete from ar_voice where singleton;end if;
  perform ar_turn(body,ref,false,now());return true;
 end if;
 if exists(select from ar_voice) then
  perform ar_review_say('Ainda estou transcrevendo o áudio anterior. Aguarde antes de enviar outro.');return true;
 end if;
 select ticket into prior from ar_review where singleton for update;

  select net.http_post(url:=t.base_url||'/message/download',
    headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
    body:=jsonb_build_object('id',voice,'return_base64',true,'generate_mp3',true,'return_link',false),
    timeout_milliseconds:=30000) into strict req from hub_whatsapp_transport t
    join vault.decrypted_secrets v on v.id=t.api_key_secret
    where t.id_empresa=19 and t.base_url='https://katsuki-prod.uazapi.com';

 insert into ar_voice(prior,reply_id,req) values(prior,ref,req);
 return true;
end $$;

alter function private.ar_review_tick() rename to ar_review_text_tick;
create function private.ar_review_tick() returns table(tok uuid,relato text,mp3 text)
language plpgsql set search_path=pg_catalog,private as $$
declare v ar_voice; b text; media jsonb;
begin
 if not ar_review_enabled() then return;end if;
 select * into v from ar_voice where singleton for update skip locked;
 if not found then return query select * from ar_review_text_tick();return;end if;
 if v.started<now()-interval '2 minutes' then
  delete from ar_voice where singleton;
  perform ar_review_say('Não consegui transcrever a tempo. Reenvie o relato em texto ou áudio.');return;
 end if;
 if v.transcribing then return;end if;

  begin
   select case when status_code=200 and length(content)<6500000 then content::jsonb end into media
    from net._http_response where id=v.req;
   if not found then return;end if;
   b:=coalesce(media->>'base64Data',media->>'base64');
   if b is null or length(b) not between 100 and 6000000 or left(b,4)<>'SUQz' and not (get_byte(decode(b,'base64'),0)=255 and get_byte(decode(b,'base64'),1)>=224) or b ~ '[^a-zA-Z0-9+/=]' then raise exception 'audio';end if;

 exception when others then
  delete from ar_voice where singleton;
  perform ar_review_say('Não consegui abrir o áudio. Envie novamente ou escreva o relato.');return;
 end;
 update ar_voice set transcribing=true where singleton;
 return query select v.tok,null::text,b;
end $$;

alter function private.ar_review_transcript(uuid,text) rename to ar_review_legacy_transcript;
create function private.ar_review_transcript(tok uuid,words text) returns void language plpgsql
set search_path=pg_catalog,private as $$
declare v ar_voice; cur uuid;
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_dialog where singleton and phase='done' for update;
 if not found then return;end if;
 delete from ar_voice where ar_voice.tok=ar_review_transcript.tok and transcribing returning * into v;
 if not found then perform ar_review_legacy_transcript(tok,words);return;end if;
 select ticket into cur from ar_review where expires>now() for update;
 if v.prior is distinct from cur or v.started<now()-interval '2 minutes' then
  perform ar_review_say('O atendimento mudou durante a transcrição. Descartei esse áudio.');return;
 end if;
 if words is null or length(trim(words)) not between 1 and 1600 then
  perform ar_review_say('Não consegui transcrever. Envie áudio mais curto ou escreva o relato.');return;
 end if;
 perform ar_turn(trim(words),v.reply_id,true,v.started);
end $$;

do $$
declare fn text; oldpart text;
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='hub_secretary_call' and pronamespace='private'::regnamespace;
 oldpart:=substring(fn from strpos(fn,'if p_args->>''p_audio''=''true'' then') for
   strpos(fn,'if private.ar_answer(')-strpos(fn,'if p_args->>''p_audio''=''true'' then'));
 if oldpart is null or length(oldpart)<100 then raise exception 'unexpected webhook';end if;
 execute replace(fn,oldpart,$route$if private.ar_inbox(p_args->>'p_phone',p_args->>'p_event_id',p_args->>'p_body',
     case when p_args->>'p_audio'='true' then p_args->>'p_event_id' end,p_args->>'p_reply_to') then
    return jsonb_build_object('status','accepted');
   end if;
   if p_args->>'p_audio'='true' then return jsonb_build_object('status','ignored');end if;
   $route$);
end $$;
revoke all on function private.ar_is_reply(bigint,text),private.ar_sources(),private.ar_turn(text,text,boolean,timestamptz),
 private.ar_inbox(text,text,text,text,text),private.ar_review_tick(),private.ar_review_transcript(uuid,text)
 from public,anon,authenticated;
CREATE OR REPLACE FUNCTION private.ar_review_input(body text, voice text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare a ar_review; q text:=ar_words(body); ids bigint[]; target bigint; req bigint;
begin
 select * into a from ar_review where singleton for update;
 if a.expires<=now() then delete from ar_review where singleton; a:=null;end if;
 if q in ('iniciar 41074','menu','ajuda','consultas','mais') then
  if q='iniciar 41074' then delete from ar_review where singleton;end if;
  return false;
 end if;
 if q='agendar 41074' then
  delete from ar_review where singleton;
  insert into ar_review(lead,phase,test_booking) values(41074,'ask',true);
  perform ar_say('Conte por texto ou áudio como foi o contato e quando deve retornar. Exemplo: pediu para ligar na próxima sexta-feira às três da tarde. Só gravo no teste após SIM ou 👍 na prévia. Para sair, digite CANCELAR.');
  return true;
 end if;
 if q ~ '^(feedback|relato|revisar)( [0-9]{1,12})?$' or (q in ('1','2','3') and a.base_note is null) then
  select highlights into ids from ar_stale_run where sent_id is not null and sent_at>now()-interval '24 hours'
   order by day desc limit 1;
  target:=nullif(regexp_replace(q,'[^0-9]','','g'),'')::bigint;
  if target between 1 and 3 then target:=ids[target];end if;
  if not coalesce(target=any(ids),false) then
   perform ar_review_say('Envie FEEDBACK e o número do lead da última cobrança (válida por 24h).');return true;
  end if;
  delete from ar_review where singleton;
  insert into ar_review(lead,phase) values(target,'ask');
  perform ar_review_say('Lead #'||target||' · Como foi o contato? Envie um texto de até 500 caracteres ou áudio de até 90 segundos nos próximos 20 minutos. Use CANCELAR para sair.');
  return true;
 end if;
 if a.lead is null then
  if voice is not null then perform ar_review_say('Antes do áudio, envie FEEDBACK e o número do lead da última cobrança.');return true;end if;
  return false;
 end if;
 if a.test_booking and q='sim' and a.phase='confirm' then
  if (a.due is null and a.origin not in ('agenda','test')) or a.due<=now() at time zone 'America/Sao_Paulo' or a.base_note is null then
   update ar_review set phase='ask',due=null,booking_day=null,booking_time=null where singleton;
   perform ar_say('Informe uma nova data e horário futuros. Nada foi gravado.');return true;
  end if;
  update ar_dialog set phase='read',request_id=null,changed=now(),due=a.due,feedback=concat_ws(' — ',a.task_ref,a.base_note),
   ticket=a.ticket,note_id=null,task_id=null,agenda_context=a.task_ref,last_error=null
   where singleton and phase='done' and a.lead=41074 and ar_review_enabled();
  if not found then return true;end if;
  delete from ar_review where singleton;
  return true;
 end if;
 if q in ('cancelar','nao') then
  delete from ar_review where singleton;
  perform ar_review_say('Atendimento cancelado. Nada foi gravado no CV.');
 elsif q='corrigir' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,audio_id=null,held=null,base_note=null,booking_day=null,booking_time=null,due=null where singleton;
  perform ar_review_say('Reenvie o relato completo do lead #'||a.lead||' em texto ou áudio.');
 elsif a.phase='confirm' and q='sim' then
  delete from ar_review where singleton;
  perform ar_review_say('Prévia confirmada para #'||a.lead||'. Simulação concluída. Nenhuma anotação ou tarefa foi criada no CV.');
 elsif a.phase='confirm' then
  perform ar_review_say('Para #'||a.lead||', digite SIM, CORRIGIR ou CANCELAR.');
 elsif a.phase<>'ask' then
  perform ar_review_say('Ainda estou processando o relato. Para substituir, digite CORRIGIR.');
 elsif q='sim' then
  perform ar_review_say('Ainda falta o relato do lead #'||a.lead||'.');
 elsif voice is not null then
  select net.http_post(url:=t.base_url||'/message/download',
    headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
    body:=jsonb_build_object('id',voice,'return_base64',true,'generate_mp3',true,'return_link',false),
    timeout_milliseconds:=30000) into strict req from hub_whatsapp_transport t
    join vault.decrypted_secrets v on v.id=t.api_key_secret
    where t.id_empresa=19 and t.base_url='https://katsuki-prod.uazapi.com';
  update ar_review set phase='download',audio_id=req,changed=now(),ticket=gen_random_uuid(),reference_day=(now() at time zone 'America/Sao_Paulo')::date where singleton;
 else
  update ar_review set phase='queue',relato=trim(body),changed=now(),ticket=gen_random_uuid(),reference_day=(now() at time zone 'America/Sao_Paulo')::date where singleton;
 end if;
 return true;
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
 if a.test_booking and a.origin not in ('agenda','test') then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_say('Não identifiquei um único retorno combinado. Reenvie o relato com o pedido de contato ou digite CANCELAR.');return;
 end if;
 if label is null or followup is null then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_review_say('Fiquei em dúvida sobre #'||a.lead||'. Conte o que aconteceu com esse cliente e se combinaram algum próximo passo.');
  return;
 end if;
 if a.origin in ('agenda','test') and a.test_booking and a.lead=41074 then
  update ar_review set phase='confirm',base_note=a.relato,relato=null,due=null,expires=now()+interval '20 minutes' where singleton;
  perform ar_prompt(true,false,concat_ws(chr(10),a.task_ref,'📝 '||a.relato,'Situação · '||label,'Próximo passo · '||followup,
    'Gravar somente a anotação no teste #41074? Nenhuma tarefa será criada.',
    'Reaja com 👍 ou digite SIM, CORRIGIR ou CANCELAR.'));return;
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
  msg:=concat_ws(chr(10),'*Retorno · #'||a.lead||'*',a.task_ref,'📝 '||note,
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

CREATE OR REPLACE FUNCTION private.ar_agenda_dispatch(l jsonb, localnow timestamp without time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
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
   if d.phase<>'done' or not ar_review_enabled() or exists(select from ar_review where expires>now())
     or exists(select from ar_voice) then continue;end if;
   delete from ar_review where expires<=now();
   insert into ar_review(lead,phase,expires,test_booking,origin,task_ref)
    values(41074,'ask',now()+interval '30 minutes',true,'agenda',
    'Feedback #'||a.task||' de '||to_char(a.starts,'DD/MM/YYYY HH24:MI'));
   a.msg:=split_part(a.msg,chr(10),1)||chr(10)||
    'Responda por texto ou áudio. Se combinaram outro contato, diga quando. Só gravo no teste após SIM ou 👍 na prévia.';
  end if;
  req:=ar_say(a.msg);
  if a.kind='after' then update ar_review set source_req=req where singleton;end if;
  insert into ar_agenda_log(kind,task,starts,request_id) values(a.kind,a.task,a.starts,req);
  n:=n+1;
 end loop;
 return n;
end $function$;
-- Explain direct replies where a broker actually sees the prompt.
do $$
declare r record; fn text;
begin
 for r in select * from (values
  ('ar_process','Telefone indisponível ou inválido no CV.'' end);','Telefone indisponível ou inválido no CV.'' end,
      ''Para simular o atendimento, use Responder neste aviso e envie texto ou áudio.'');'),
  ('ar_first_tick','Prévia privada. Nenhuma resposta será gravada neste lead.','Use Responder neste aviso e conte por texto ou áudio. Simulação sem gravação no CV.'),
  ('ar_stale_summary','Para simular um feedback, envie FEEDBACK e o número do lead. Depois envie texto ou áudio. Nada será gravado no CV.','Use Responder e conte por texto ou áudio como foi o contato. Se houver vários leads, indique a posição ou o número. Simulação sem gravação no CV.'),
  ('ar_query_text','Consultas não alteram o CV.','Você também pode perguntar por áudio. Consultas não alteram o CV.')
 ) as edits(name,before_text,after_text) loop
  select pg_get_functiondef(oid) into strict fn from pg_proc where pronamespace='private'::regnamespace
   and proname=r.name and strpos(prosrc,r.before_text)>0;
  execute replace(fn,r.before_text,r.after_text);
 end loop;
end $$;
