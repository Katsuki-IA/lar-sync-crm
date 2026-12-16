-- AR 19. Only explicit AGENDAR 41074 opens the writable test path.
alter table private.ar_review add column test_booking boolean not null default false,
 add column base_note text, add column booking_day date, add column booking_time time,
 add column due timestamp, add column reference_day date,
 add constraint ar_review_test_only check(not test_booking or lead=41074);

create function private.ar_when(words text, ref date)
returns table(day_at date,time_at time,unclear boolean)
language plpgsql immutable set search_path=pg_catalog,private as $$
declare s text; days text[]; times text[]; x text[]; h int; m int; dow int; y int; part text;
 nums text[]:=array['uma','duas','tres','quatro','cinco','seis','sete','oito','nove','dez','onze','doze'];
begin
 s:=trim(regexp_replace(translate(lower(words),'áàãâéêíóôõúçü','aaaaeeioooucu'),'[^a-z0-9:/]+',' ','g'));
 s:=regexp_replace(s,'\m(segunda|terca|quarta|quinta|sexta) feira\M','\1','g');
 s:=replace(replace(replace(s,'depois de amanha','depois amanha'),'meio dia','12h'),' e meia',' e 30');
 unclear:=s ~ '\m(ou|entre|exceto|semana que vem|semana passada|passad[ao]|nao ligar|nao retornar|cancelar|desmarcar|mes que vem)\M';
 select array_agg(r[1]) into days from regexp_matches(s,'\m(depois amanha|amanha|hoje|segunda|terca|quarta|quinta|sexta|sabado|domingo|[0-9]{1,2}/[0-9]{1,2}(?:/[0-9]{2,4})?)\M','g') r;
 if cardinality(days)>1 then unclear:=true;
 elsif days[1] in ('hoje','amanha','depois amanha') then
  day_at:=ref+array_position(array['hoje','amanha','depois amanha'],days[1])-1;
 elsif days[1] like '%/%' then
  x:=string_to_array(days[1],'/');y:=coalesce(x[3]::int,extract(year from ref)::int);
  if y<100 then y:=2000+y;end if;
  day_at:=make_date(y,x[2]::int,x[1]::int);
 elsif days[1] is not null then
  dow:=array_position(array['segunda','terca','quarta','quinta','sexta','sabado','domingo'],days[1]);
  day_at:=ref+mod(dow-extract(isodow from ref)::int+6,7)+1;
 end if;
 s:=regexp_replace(s,'\m[0-9]{1,2}/[0-9]{1,2}(/[0-9]{2,4})?\M',' ','g');
 for i in 1..12 loop
  s:=regexp_replace(s,'\m'||nums[i]||'\M(?= (horas?|da tarde|da manha|da noite|e 30)\M)',i::text,'g');
 end loop;
 s:=regexp_replace(s,'\m([0-9]{1,2}) (?:horas? )?e 30\M','\1:30','g');
 s:=regexp_replace(s,'\m([0-9]{1,2}) horas?\M','\1h','g');
 s:=regexp_replace(s,'\m([0-9]{1,2})h ([0-9]{2})\M','\1h\2','g');
 select array_agg(trim(r[1])) into times from regexp_matches(s,
 '\m((?:(?:as|pelas|a) )?[0-9]{1,2}(?:(?:h|:)[0-9]{2}|h)(?: (?:da|de) (?:manha|tarde|noite))?|(?:as|pelas) [0-9]{1,2}(?: (?:da|de) (?:manha|tarde|noite))?|[0-9]{1,2} (?:da|de) (?:manha|tarde|noite))\M','g') r;
 if s ~ '^[0-9]{1,2}$' then times:=array[s];end if;
 if cardinality(times)>1 or s ~ ':[0-9]\M|:[0-9]{3}|[0-9]h[0-9]\M|[0-9]:\M|[0-9]:$|[0-9] minutos' then unclear:=true;
 elsif times[1] is not null then
  x:=regexp_match(times[1],'([0-9]{1,2})(?:[h:]([0-9]{2}))?');
  h:=x[1]::int;m:=coalesce(x[2]::int,0);part:=substring(times[1] from '(manha|tarde|noite)');
  if part is not null and h not between 1 and 12 then unclear:=true;
  elsif part in ('tarde','noite') and h<12 then h:=h+12;
  elsif part='manha' and h=12 then h:=0;
  elsif h between 1 and 7 and part is null and times[1] !~ '\m0[1-7]' then h:=null;end if;
  if h is not null then time_at:=make_time(h,m,0);end if;
 end if;
 return next;
exception when datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
 unclear:=true;return next;
end $$;
create function private.ar_booking_prepare(tok uuid) returns void language plpgsql
set search_path=pg_catalog,private as $$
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
    case when a.test_booking then 'Digite SIM para gravar a anotação e criar a tarefa no CV apenas no teste #41074.'
     else 'Digite SIM para confirmar a simulação. Nada será gravado no CV.' end,
    'Ou digite CORRIGIR ou CANCELAR. Válido por 20 minutos.');
 end if;
 update ar_review set phase=case when dt is null then 'ask' else 'confirm' end,
  base_note=note,booking_day=d,booking_time=t,due=dt,relato=null,expires=now()+interval '20 minutes',
  ticket=gen_random_uuid(),reference_day=null where singleton;
 if a.test_booking then perform ar_say(msg);else perform ar_review_say(msg);end if;
end $$;
revoke all on function private.ar_booking_prepare(uuid),private.ar_when(text,date) from public,anon,authenticated;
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
  perform ar_say('Conte por texto ou áudio como foi o contato e quando deve retornar. Exemplo: pediu para ligar na próxima sexta-feira às três da tarde. Só gravo no lead de teste após você digitar SIM. Para sair, digite CANCELAR.');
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
  if a.due is null or a.due<=now() at time zone 'America/Sao_Paulo' or a.base_note is null then
   update ar_review set phase='ask',due=null,booking_day=null,booking_time=null where singleton;
   perform ar_say('Informe uma nova data e horário futuros. Nada foi gravado.');return true;
  end if;
  update ar_dialog set phase='read',request_id=null,changed=now(),due=a.due,feedback=a.base_note,
   ticket=a.ticket,note_id=null,task_id=null,agenda_context=null,last_error=null
   where singleton and phase='done' and a.lead=41074 and ar_review_enabled();
  if not found then return true;end if;
  delete from ar_review where singleton;
  return true;
 end if;
 if q in ('cancelar','nao') then
  delete from ar_review where singleton;
  perform ar_review_say('Simulação cancelada. Nada foi gravado no CV.');
 elsif q='corrigir' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,audio_id=null,base_note=null,booking_day=null,booking_time=null,due=null where singleton;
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
 perform ar_review_say(concat_ws(chr(10),'*Prévia do lead #'||a.lead||'*','📝 '||a.relato,
 'Situação relatada · '||label,'Próximo passo · '||followup,'',
 'Digite SIM para confirmar a simulação, CORRIGIR ou CANCELAR. Nada será gravado ou agendado no CV.'));
end $function$;

CREATE OR REPLACE FUNCTION private.ar_review_tick()
 RETURNS TABLE(tok uuid, relato text, mp3 text)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare a ar_review; media jsonb; b text;
begin
 delete from ar_review where expires<=now();
 if not ar_review_enabled() or not exists(select from ar_dialog where phase='done') then return;end if;
 select * into a from ar_review where singleton for update skip locked;
 if not found or a.phase in ('ask','confirm') then return;end if;
 if a.changed<now()-interval '2 minutes' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,audio_id=null where singleton;
  perform ar_review_say('Não consegui processar o relato. Tente novamente por texto.');return;
 end if;
 if a.phase='download' then
  begin
   select case when status_code=200 and length(content)<6500000 then content::jsonb end into media
    from net._http_response where id=a.audio_id;
   if not found then return;end if;
   b:=coalesce(media->>'base64Data',media->>'base64');
   if b is null or length(b) not between 100 and 6000000 or left(b,4)<>'SUQz' and not (get_byte(decode(b,'base64'),0)=255 and get_byte(decode(b,'base64'),1)>=224) or b ~ '[^a-zA-Z0-9+/=]' then raise exception 'audio';end if;
  exception when others then
   update ar_review set phase='ask',audio_id=null where singleton;
   perform ar_review_say('Não consegui abrir o áudio. Envie novamente ou escreva o relato.');return;
  end;
  update ar_review set phase='transcribe',changed=now() where singleton;
  return query select a.ticket,null::text,b;
 elsif a.phase='queue' then
  update ar_review set phase='think',changed=now() where singleton;
  if a.base_note is not null then perform ar_booking_prepare(a.ticket);return;end if;
  return query select a.ticket,a.relato,null::text;
 end if;
end $function$;

CREATE OR REPLACE FUNCTION private.ar_review_transcript(tok uuid, words text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'private'
AS $function$
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_review where ticket=tok and phase='transcribe' and expires>now() for update;
 if not found then return;end if;
 if words is null or length(trim(words)) not between 2 and 1600 then
  update ar_review set phase='ask',audio_id=null where singleton;
  perform ar_review_say('Não consegui transcrever com segurança. Envie um áudio menor ou digite o relato.');
 else
  update ar_review set phase='queue',relato=trim(words),audio_id=null,changed=now() where singleton;
 end if;
end $function$;
