-- Private AR pilot, only marked returns of #41074. No DELETE endpoint, no visit changes.
create table private.ar_task_control(
 singleton boolean primary key default true check(singleton), enabled_until timestamptz,
 allow_patch boolean not null default false, sample jsonb, sampled_at timestamptz,
 check(sample is null or (enabled_until is null and not allow_patch))
);
insert into private.ar_task_control default values;
alter table private.ar_task_control enable row level security;
revoke all on private.ar_task_control from public,anon,authenticated;

alter table private.ar_review
 add column task_action text check(task_action in ('list','C','CA','move')),
 add column task_number bigint, add column task_state text,
 add column task_snapshot jsonb, add column task_claim uuid,
 add constraint ar_task_scope check(origin<>'task' or (lead=41074 and not test_booking
  and task_action is not null and (task_action='list' or task_number is not null)));
create table private.ar_task_audit(
 ticket uuid primary key, task bigint not null, action text not null, original timestamp not null,
 proposed timestamp, attempted timestamptz not null default now(), verified timestamptz
);
alter table private.ar_task_audit enable row level security;
revoke all on private.ar_task_audit from public,anon,authenticated;

create function private.ar_task_input(body text,spoken boolean,received timestamptz)
returns boolean language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; q text:=ar_words(body); op text; num bigint; why text; f record;
 day1 date; time1 time; newtime timestamp; words text; localnow timestamp:=now() at time zone 'America/Sao_Paulo';
begin
 select * into a from ar_review where singleton for update;
 if q in ('tarefas do teste','listar tarefas do teste','tarefas 41074','minhas tarefas do teste','tarefas vencidas do teste','pendencias do teste') then op:='list';
 elsif q ~ '^(quero |pode |por favor )?(concluir|conclua|finalizar|finalize|cancelar|cancele|remarcar|remarque|reagendar|reagende|adiar|adie) (a |o )?(tarefa|retorno)( |$)' then
  op:=case when q ~ '\m(cancelar|cancele)\M' then 'CA' when q ~ '\m(concluir|conclua|finalizar|finalize)\M' then 'C' else 'move' end;
  if regexp_count(q,'\m[0-9]{5,12}\M')<>1 or q ~ '\m(ou|exceto|nao|todas|todos)\M' or
   regexp_count(q,'\m(tarefa|retorno)\M')>1 then
   perform ar_say('Informe uma tarefa por vez, com o número. Para consultar, diga “tarefas do teste”.');return true;
  end if;
  num:=substring(q from '\m([0-9]{5,12})\M')::bigint;
  if num in (48392,48265,48266) then perform ar_say('Essa tarefa ou visita está protegida. Nada foi alterado.');return true;end if;
 end if;
 if a.origin='task' then
  if a.task_state in ('check','patch','verify') then
   perform ar_say('A operação já foi confirmada. Aguarde a conferência no CV.');return true;
  end if;
  if q in ('cancelar','nao','corrigir') then
   delete from ar_review where singleton;
   perform ar_say(case when q='corrigir' then 'Envie o pedido completo corrigido, incluindo o número da tarefa.' else 'Pedido descartado. Nada foi alterado.' end);return true;
  elsif a.phase='confirm' then
   if not spoken and q='sim' and a.expires>now() and a.task_state='ready' and
    (a.due is null or a.due>localnow) and exists(select from ar_task_control where allow_patch and enabled_until>now()+interval '2 minutes') then
    update ar_review set phase='ask',task_state='check',changed=now(),expires=now()+interval '5 minutes',
      prompt_request=null where singleton;
   elsif q='sim' then
    delete from ar_review where singleton;
    perform ar_say('A prévia ou a autorização venceu. Nada foi alterado. Faça um novo pedido.');
   else perform ar_say('Confirme na prévia com 👍 ou SIM, ou use CORRIGIR ou CANCELAR.');end if;
   return true;
  elsif a.task_state<>'detail' then
   perform ar_say('Estou consultando o CV. Aguarde ou digite CANCELAR.');return true;
  elsif op is not null then
   perform ar_say('Para trocar o pedido, digite CORRIGIR.');return true;
  end if;
  op:=a.task_action;num:=a.task_number;words:=trim(body);
 elsif op is null then return false;
 elsif a.lead is not null then
  perform ar_say('Há outro atendimento em andamento. Finalize ou cancele antes de gerenciar tarefas.');return true;
 else
  if not exists(select from ar_task_control where enabled_until>now()+interval '2 minutes' or (sample is not null and sampled_at>now()-interval '6 hours')) then
   perform ar_say('O acesso à agenda v4 está indisponível. Nada foi alterado.');return true;
  end if;
  words:=trim(regexp_replace(body,'^.*?'||coalesce(num::text,'0')||'[\s:.,—-]*',''));
  insert into ar_review(lead,origin,phase,task_number,task_action,task_state)
   values(41074,'task','ask',num,op,case when op='list' then 'lookup' else 'detail' end);
  update ar_review set expires=now()+interval '10 minutes' where singleton;
 end if;
 if op='list' then return true;end if;
 if op='move' then
  select * into f from ar_when(words,(received at time zone 'America/Sao_Paulo')::date);
  day1:=coalesce(f.day_at,a.booking_day);time1:=coalesce(f.time_at,a.booking_time);
  newtime:=day1+time1;
  if f.unclear or newtime<=localnow or day1<localnow::date then
   update ar_review set booking_day=null,booking_time=null where singleton;
   perform ar_say('Envie uma única data e hora futuras. Exemplo: amanhã às 15h.');return true;
  elsif newtime is null then
   update ar_review set booking_day=day1,booking_time=time1 where singleton;
   perform ar_say(case when day1 is null and time1 is null then 'Para qual dia e horário?' when day1 is null then 'Para qual dia?' else 'Qual horário?' end);return true;
  end if;
 else
  why:=trim(regexp_replace(words,'^(motivo|pois|porque)[ :,-]+','','i'));
  if length(why) not between 4 and 300 or ar_words(why) in ('sim','confirmar','ok','motivo') then
   perform ar_say('Qual o motivo para '||case op when 'C' then 'concluir' else 'cancelar' end||' a tarefa #'||num||'? Envie de 4 a 300 caracteres.');return true;
  end if;
 end if;
 update ar_review set due=newtime,base_note=why,task_state='lookup',changed=now(),ticket=gen_random_uuid() where singleton;
 return true;
end $$;
create function private.ar_task_tick() returns table(claim uuid,method text,suffix text,payload jsonb)
language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; writing boolean;
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_dialog where singleton and phase='done' for update skip locked;
 if not found then return;end if;
 select * into a from ar_review where singleton and origin='task' and expires>now() for update skip locked;
 if not found or a.task_state not in ('lookup','check','patch','verify') then return;end if;
 if a.task_claim is not null and a.changed>now()-interval '75 seconds' then return;end if;
 writing:=a.task_state='patch';
 if a.task_claim is not null or not exists(select from ar_task_control where enabled_until>now()
      and (not writing or allow_patch)) or (writing and (a.due<=now() at time zone 'America/Sao_Paulo' or
      a.changed<now()-interval '45 seconds' or a.task_snapshot is null or a.task_action='list')) then
  delete from ar_review where singleton;
  perform ar_say('Não foi possível confirmar a operação. Confira a ficha no CV antes de repetir.');return;
 end if;
 claim:=gen_random_uuid();method:='GET';payload:='{}';
 suffix:=case when a.task_action='list' then '?limitePagina=500' else '/'||a.task_number end;
 if writing then
  insert into ar_task_audit(ticket,task,action,original,proposed)
  values(a.ticket,a.task_number,a.task_action,(a.task_snapshot->>'data')::timestamp,a.due)
  on conflict do nothing;
  if not found then return;end if;
  method:='PATCH';
  if a.task_action='move' then
   payload:=jsonb_build_object('data',to_char(a.due,'YYYY-MM-DD HH24:MI:SS'));
  else
   suffix:=suffix||'/situacao';
   payload:=jsonb_build_object('situacao',a.task_action,case when a.task_action='C' then 'motivoConcluido' else 'motivoCancelamento' end,a.base_note);
  end if;
 end if;
 update ar_review set task_claim=claim,changed=now() where singleton;
 return next;
end $$;

create function private.ar_task_result(token_id uuid,reply jsonb) returns void
language plpgsql set search_path=pg_catalog,private as $$
declare info text; a ar_review; t jsonb:=reply->'data'; dt timestamp; msg text; snapshot jsonb; n int;
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_dialog where singleton and phase='done' for update;
 if not found then return;end if;
 select * into a from ar_review where task_claim=token_id and origin='task' and expires>now() for update;
 if not found then return;end if;
 select 'SIMULAÇÃO · leitura de '||to_char(sampled_at at time zone 'America/Sao_Paulo','DD/MM HH24:MI')||chr(10)
 into info from ar_task_control where sample is not null;
 info:=coalesce(info,'');
 begin
  if reply->>'code' is distinct from '200' or t is null then raise exception 'response';end if;
  if a.task_action='list' then
   if jsonb_array_length(t) is distinct from (reply#>>'{pagination,totalRegistros}')::int then raise exception 'pagination';end if;
   with tasks as (
    select (v->>'idtarefa')::bigint id,(v->>'data')::timestamp starts
    from jsonb_array_elements(t) v where v->>'idlead'='41074' and v->>'situacao' in ('P','A')
     and coalesce(v->>'tipoInteracao','T')='T' and v->>'nome' ~ '^\[Teste AR [0-9a-f-]{36}\] Retorno$'
     and v->>'idtarefa' not in ('48265','48266','48392')
    order by starts,id limit 20
   )
   select string_agg(case when starts<now() at time zone 'America/Sao_Paulo' then '🔴 ' else '📅 ' end||
    '#'||id||' · '||to_char(starts,'DD/MM/YYYY HH24:MI'),chr(10) order by starts,id) into msg from tasks;
   delete from ar_review where singleton;
   perform ar_say(info||concat_ws(chr(10),'Retornos em aberto · até 20 por ordem de data',coalesce(msg,'Nenhum retorno em aberto.'),
    '🔴 Horário passado. Para alterar, diga concluir, cancelar ou reagendar tarefa e informe o número.'));return;
  end if;
  if t->>'idtarefa' is distinct from a.task_number::text then raise exception 'identity';end if;
  if a.task_state='patch' then
   update ar_review set task_claim=null,task_state='verify',changed=now() where singleton;return;
  end if;
  if t->>'idlead' is distinct from '41074' or coalesce(t->>'tipoInteracao','T')<>'T'
    or coalesce(t->>'nome','') !~ '^\[Teste AR [0-9a-f-]{36}\] Retorno$'
    or a.task_number in (48265,48266,48392) or t->>'data' is null then raise exception 'scope';end if;
  dt:=(t->>'data')::timestamp;
  snapshot:=jsonb_build_object('data',dt,'nome',t->>'nome','situacao',t->>'situacao','hash',md5(t::text));
  if a.task_state='verify' then
   if t->>'nome' is distinct from a.task_snapshot->>'nome' or
    (a.task_action='move' and (dt is distinct from a.due or t->>'situacao' is distinct from a.task_snapshot->>'situacao'))
    or (a.task_action<>'move' and t->>'situacao' is distinct from a.task_action) then raise exception 'verify';end if;
   update ar_task_audit set verified=now() where ticket=a.ticket;
   update ar_agenda_control set next_check=now() where singleton;
   delete from ar_review where singleton;
   perform ar_say('✅ Tarefa #'||a.task_number||case a.task_action when 'C' then ' concluída'
    when 'CA' then ' cancelada' else ' reagendada para '||to_char(dt,'DD/MM/YYYY HH24:MI') end||'. Conferi no CV.');return;
  end if;
  if coalesce(t->>'situacao','') not in ('P','A') or a.due=dt or a.due<=now() at time zone 'America/Sao_Paulo' then
   raise exception 'state';end if;
  if a.task_state='check' then
   if snapshot is distinct from a.task_snapshot then raise exception 'state';end if;
   update ar_review set task_claim=null,task_state='patch',changed=now() where singleton;return;
  end if;
  if a.task_state<>'lookup' then raise exception 'state';end if;
  msg:=concat_ws(chr(10),case a.task_action when 'C' then 'Concluir' when 'CA' then 'Cancelar' else 'Reagendar' end||
   ' retorno #'||a.task_number||' no CV?', 'Horário atual · '||to_char(dt,'DD/MM/YYYY HH24:MI'),
   case when a.task_action='move' then 'Novo horário · '||to_char(a.due,'DD/MM/YYYY HH24:MI')||' (Brasília)' else 'Motivo · '||a.base_note end);
  if not exists(select from ar_task_control where allow_patch and enabled_until>now()+interval '2 minutes') then
   delete from ar_review where singleton;
   perform ar_say(info||msg||chr(10)||'Apenas prévia. A edição está desativada.');return;
  end if;
  update ar_review set task_snapshot=snapshot,task_claim=null,task_state='ready',phase='confirm',
    changed=now(),expires=now()+interval '10 minutes' where singleton;
  perform ar_prompt(true,false,msg||chr(10)||'Confirme com 👍 nesta mensagem ou digite SIM em até 10 minutos. CORRIGIR refaz o pedido. CANCELAR descarta a prévia.');
 exception when others then
  delete from ar_review where singleton;
  perform ar_say(case when a.task_state in ('patch','verify') then 'Não confirmei a alteração. Confira no CV antes de repetir.'
   when sqlerrm='scope' then 'Só posso alterar retornos do teste #41074. Visitas estão protegidas.'
   when sqlerrm='state' then 'O estado ou horário não permite a alteração, ou a tarefa mudou. Consulte as tarefas novamente.'
   else 'Não consegui consultar essa tarefa na API v4. Nada foi enviado para edição.' end);
 end;
end $$;
-- The short-lived read-only demo never calls the worker or accepts writes.
create function private.ar_task_demo() returns void language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; sample_data jsonb; ticket_id uuid:=gen_random_uuid(); response jsonb;
begin
 select sample into sample_data from ar_task_control where sample is not null and not allow_patch;
 if not found then return;end if;
 select * into a from ar_review where origin='task' and task_state='lookup' for update;
 if not found then return;end if;
 if not exists(select from ar_task_control where sampled_at>now()-interval '6 hours') then
  delete from ar_review where singleton;perform ar_say('Leitura de teste expirada. Nada foi alterado.');return;
 end if;
 if a.task_action='list' then
  response:=jsonb_build_object('code',200,'data',sample_data,'pagination',jsonb_build_object('totalRegistros',jsonb_array_length(sample_data)));
 else
  select jsonb_build_object('code',200,'data',v) into response from jsonb_array_elements(sample_data) v where v->>'idtarefa'=a.task_number::text;
  if not found then delete from ar_review where singleton;perform ar_say('Esse retorno não consta na leitura de teste.');return;end if;
 end if;
 update ar_review set task_claim=ticket_id where singleton;
 perform ar_task_result(ticket_id,response);
end $$;
revoke all on function private.ar_task_demo() from public,anon,authenticated;
-- Intercept only explicit task commands, after the existing checks on spoken and quoted confirmations.
do $$
declare fn text; anchor text;
begin
 anchor:='if q in (''sim'',''nao'',''cancelar'',''corrigir'') then';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_turn' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'if ar_task_input(body,spoken,received) then perform ar_task_demo();return;end if; '||anchor);
 anchor:='if q in (''iniciar 41074'',''menu'',''ajuda'',''consultas'',''mais'') then';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_review_input' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'if a.origin=''task'' then return ar_task_input(body,false,now());end if; '||anchor);
 anchor:='and id not in (48265,48266)';
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_agenda_items' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,anchor||' and not exists(select from private.ar_task_audit z where z.task=items.id and z.action in (''C'',''CA'') and z.verified is not null)');
end $$;
revoke all on function private.ar_task_input(text,boolean,timestamptz),private.ar_task_tick(),private.ar_task_result(uuid,jsonb)
 from public,anon,authenticated;
