-- Private AR pilot. No CV write or task creation, even after SIM.
create table private.ar_review(
 singleton bool primary key default true check(singleton), lead bigint not null,
 phase text not null, ticket uuid default gen_random_uuid(), expires timestamptz default now()+interval '20 minutes',
 relato text, audio_id bigint, changed timestamptz default now()
);
alter table private.ar_review enable row level security;
revoke all on private.ar_review from public,anon,authenticated;

create function private.ar_review_say(msg text) returns void language plpgsql
set search_path=pg_catalog,private as $$
declare req bigint;
begin
  select net.http_post(url:=t.base_url||'/send/text',
   headers:=jsonb_build_object('Content-Type','application/json','token',v.decrypted_secret),
   body:=jsonb_build_object('number',p.destination,'text','🧪 *Priscila · simulação*'||chr(10)||msg,'linkPreview',false),timeout_milliseconds:=20000)
   into strict req from hub_whatsapp_transport t join public.hub_whatsapp_channels c using(id_empresa)
   join vault.decrypted_secrets v on v.id=t.api_key_secret cross join ar_pilot p
   where t.id_empresa=19 and c.instance='secretaria-andrade-ribeiro' and c.enabled and not c.auto_send
   and p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa' and t.base_url='https://katsuki-prod.uazapi.com';

end $$;

create function private.ar_review_input(body text, voice text default null) returns boolean
language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; q text:=ar_words(body); ids bigint[]; target bigint; req bigint;
begin
 select * into a from ar_review where singleton for update;
 if a.expires<=now() then delete from ar_review where singleton; a:=null;end if;
 if q in ('iniciar 41074','menu','ajuda','consultas','mais') then
  if q='iniciar 41074' then delete from ar_review where singleton;end if;
  return false;
 end if;
 if q ~ '^(feedback|relato|revisar)( [0-9]{1,12})?$' or q in ('1','2','3') then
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
 if q in ('cancelar','nao') then
  delete from ar_review where singleton;
  perform ar_review_say('Simulação cancelada. Nada foi gravado no CV.');
 elsif q='corrigir' then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null,audio_id=null where singleton;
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
  update ar_review set phase='download',audio_id=req,changed=now(),ticket=gen_random_uuid() where singleton;
 else
  update ar_review set phase='queue',relato=trim(body),changed=now(),ticket=gen_random_uuid() where singleton;
 end if;
 return true;
end $$;
create function private.ar_review_enabled() returns boolean language sql stable set search_path=pg_catalog,private as $$
 select exists(select from ar_pilot p join public.hub_whatsapp_channels c on c.id_empresa=19
 join public.hub_company_modules m using(id_empresa)
 where p.enabled and md5(p.destination)='39cc167081477904995fa08adf70d4fa'
 and c.enabled and not c.auto_send and c.instance='secretaria-andrade-ribeiro' and m.crm)
 and exists(select from ar_cv_broker where broker=318 and manager_id=313 and label='Priscila')
$$;

create function private.ar_review_tick() returns table(tok uuid,relato text,mp3 text)
language plpgsql set search_path=pg_catalog,private as $$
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
  return query select a.ticket,a.relato,null::text;
 end if;
end $$;

create function private.ar_review_transcript(tok uuid,words text) returns void language plpgsql
set search_path=pg_catalog,private as $$
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_review where ticket=tok and phase='transcribe' and expires>now() for update;
 if not found then return;end if;
 if words is null or length(trim(words)) not between 4 and 1600 then
  update ar_review set phase='ask',audio_id=null where singleton;
  perform ar_review_say('Não consegui transcrever com segurança. Envie um áudio menor ou digite o relato.');
 else
  update ar_review set phase='queue',relato=trim(words),audio_id=null,changed=now() where singleton;
 end if;
end $$;

create function private.ar_review_preview(tok uuid,result text,action text) returns void language plpgsql
set search_path=pg_catalog,private as $$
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
 if label is null or followup is null then
  update ar_review set phase='ask',ticket=gen_random_uuid(),relato=null where singleton;
  perform ar_review_say('Fiquei em dúvida sobre #'||a.lead||'. Conte o que aconteceu com esse cliente e se combinaram algum próximo passo.');
  return;
 end if;
 update ar_review set phase='confirm',expires=now()+interval '20 minutes',relato=null where singleton;
 perform ar_review_say(concat_ws(chr(10),'*Prévia do lead #'||a.lead||'*','📝 '||a.relato,
 'Situação relatada · '||label,'Próximo passo · '||followup,'',
 'Digite SIM para confirmar a simulação, CORRIGIR ou CANCELAR. Nada será gravado ou agendado no CV.'));
end $$;
-- Only pilot messages after the existing authentication and deduplication gates.
do $$
declare fn text; anchor text:='if ar_ask(body,d.phase) then';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_answer' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,$hook$if d.phase='done' and ar_review_enabled() then
  if ar_review_input(body) then return true;end if;
 end if;
 $hook$||anchor);
 anchor:='if private.ar_answer(';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='hub_secretary_call' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,$hook$if p_args->>'p_audio'='true' then
    if private.ar_review_enabled() and p_args->>'p_event_id' ~ '^[a-zA-Z0-9_:-]{1,200}$'
      and exists(select from private.ar_dialog d cross join private.ar_pilot p where d.phase='done'
       and p_args->>'p_phone' in (p.destination,d.sender) for update of d) then
     insert into private.ar_dialog_seen values(p_args->>'p_event_id',now()) on conflict do nothing;
     if found then perform private.ar_review_input('',p_args->>'p_event_id');end if;
    end if;
    return jsonb_build_object('status','ignored_or_received');
   end if;
   $hook$||anchor);
 anchor:='Piloto privado. Nenhum cliente foi avisado. Respostas a este lembrete não atualizam o CV.';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_stale_summary' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'Para simular um feedback, envie FEEDBACK e o número do lead. Depois envie texto ou áudio. Nada será gravado no CV.');
end $$;
revoke all on function private.ar_review_say(text),private.ar_review_input(text,text),private.ar_review_enabled(),
 private.ar_review_tick(),private.ar_review_transcript(uuid,text),private.ar_review_preview(uuid,text,text)
 from public,anon,authenticated;
