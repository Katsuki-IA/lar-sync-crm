-- Run after ar-stages-ack.sql. Only AR test 41074, stage 9 -> 8.
create table private.ar_stage_attempt(
 ticket uuid primary key, attempted timestamptz default now(), code integer, verified timestamptz
);
alter table private.ar_stage_attempt enable row level security;
revoke all on private.ar_stage_attempt from public,anon,authenticated;

create function private.ar_stage_input(q text,spoken boolean,received timestamptz)
returns boolean language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review;
begin
 select * into a from ar_review where singleton for update;
 if a.origin='stage' then
  if a.task_state in ('patch','verify') then
   perform ar_say('Estou conferindo a alteração no CV. Aguarde.');
  elsif q in ('cancelar','nao','corrigir') then
   delete from ar_review where singleton;
   perform ar_say('Pedido cancelado. Não alterei a etapa.');
  elsif a.phase='confirm' and a.task_state='ready' and q='sim' and not spoken and received>=date_trunc('second',a.changed)
    and a.expires>now() and exists(select from net._http_response where id=a.prompt_request and status_code=200
      and content::jsonb->>'fromMe'='true' and content::jsonb->>'isGroup'='false') then
   update ar_review set phase='ask',task_state='check',prompt_request=null,changed=now(),expires=now()+interval '3 minutes' where singleton;
   perform ar_say('Vou conferir a etapa novamente antes de atualizar o CV.');
  elsif a.phase='confirm' then perform ar_say('Confirme a prévia com SIM escrito ou 👍, ou digite CANCELAR.');
  else perform ar_say('Consultando o CV. Para desistir, digite CANCELAR.');end if;
  return true;
 end if;
 if q not in ('visita realizada no teste','visita realizada 41074','fiz a visita do teste','marcar visita realizada no teste') then return false;end if;
 if a.lead is not null then perform ar_say('Finalize o atendimento atual antes de mudar a etapa.');return true;end if;
 if not ar_review_enabled() or not exists(select from ar_task_control where allow_patch and enabled_until>now()+interval '3 minutes') then
  perform ar_say('A edição de etapas está indisponível. Nada foi alterado.');return true;end if;
 insert into ar_review(lead,origin,phase,task_state,expires) values(41074,'stage','ask','preview',now()+interval '3 minutes');
 perform ar_say('🔎 Vou conferir se o CV permite marcar a visita como realizada.');
 return true;
end $$;

create function private.ar_stage_edit_tick() returns table(claim uuid)
language plpgsql set search_path=pg_catalog,private as $$
declare a ar_review; cv public.credentials; h jsonb; r net._http_response; j jsonb; l jsonb; req bigint; msg text; status int;
begin
 if not ar_review_enabled() then return;end if;
 perform from ar_dialog where singleton and phase='done' for update skip locked;
 if not found then return;end if;
 select * into a from ar_review where singleton and origin='stage' and lead=41074 and phase='ask' and expires>now() for update skip locked;
 if not found then return;end if;
 begin
  if a.task_state='patch' then
   if a.changed>now()-interval '50 seconds' then return;end if;
   update ar_review set task_state='verify',changed=now() where singleton;return;
  end if;
  if a.task_state not in ('preview','check','verify') then raise exception 'invalid';end if;
  if a.task_state<>'verify' and not exists(select from ar_task_control where allow_patch and enabled_until>now()+interval '2 minutes') then raise exception 'expired';end if;
  select * into strict cv from public.credentials where id_empresa=19 and rtrim(cv_crm_url,'/')='https://ar.cvcrm.com.br';
  h:=jsonb_build_object('email',cv.cv_crm_email,'token',cv.cv_crm_token,'Accept','application/json');
  if a.task_snapshot is null then
   req:=net.http_get(url:='https://ar.cvcrm.com.br/api/v1/comercial/leads',headers:=h,params:='{"idlead":"41074","limit":"1"}',timeout_milliseconds:=20000);
   update ar_review set task_snapshot=jsonb_build_object('lead',req),changed=now() where singleton;return;
  end if;
  select * into r from net._http_response where id=(a.task_snapshot->>'lead')::bigint;
  if not found and a.changed>now()-interval '35 seconds' then return;end if;
  if r.status_code is distinct from 200 or r.created<now()-interval '55 seconds' then raise exception 'read';end if;
  j:=r.content::jsonb;l:=j#>'{leads,0}';
  if j->>'total' is distinct from '1' or l->>'idlead' is distinct from '41074'
    or l->>'nome' is distinct from 'TESTE SECRETÁRIA KATSUKI' or l#>>'{gestor,id}' is distinct from '117'
    or l#>>'{corretor,id}' is not null or lower(l->>'email') is distinct from lower(cv.cv_crm_email)
    or l->>'telefone' is distinct from '+'||(select destination from ar_pilot) then raise exception 'scope';end if;
  if a.task_state='verify' then
   select code into strict status from ar_stage_attempt where ticket=a.ticket;
   if l#>>'{situacao,id}'='8' and l#>>'{situacao,nome}'='Visita Realizada' then
    update ar_stage_attempt set verified=now() where ticket=a.ticket;
    msg:='✅ Conferi no CV. O lead #41074 está em Visita Realizada.';
   elsif status=403 then msg:='O CV negou permissão para alterar a etapa. Confira o perfil do gestor.';
   elsif status=401 then msg:='O CV recusou a credencial. Verifique o acesso da integração.';
   elsif status=422 then msg:='O CV recusou a transição por uma regra comercial. Confira a ficha.';
   else raise exception 'unverified';end if;
  elsif l#>>'{situacao,id}' is distinct from '9' or l#>>'{situacao,nome}' is distinct from 'Visita Agendada' then
   msg:='O lead não está em Visita Agendada. Não alterei a etapa.';
  elsif not (a.task_snapshot ? 'flow') then
   req:=net.http_get(url:='https://ar.cvcrm.com.br/api/v1/configuracoes/workflows/leads/9',headers:=h,timeout_milliseconds:=20000);
   update ar_review set task_snapshot=task_snapshot||jsonb_build_object('flow',req),changed=now() where singleton;return;
  else
   select * into r from net._http_response where id=(a.task_snapshot->>'flow')::bigint;
   if not found and a.changed>now()-interval '35 seconds' then return;end if;
   if r.status_code is distinct from 200 then raise exception 'workflow';end if;
   j:=r.content::jsonb;perform ar_stage_text(9,j);
   if not exists(select from jsonb_array_elements(j) s where s->>'idsituacao'='8' and s->>'nome'='Visita Realizada'
    and s->>'disponivel'='true' and coalesce(s#>>'{flags,cancelada}','N')='N') then raise exception 'blocked';end if;
   if a.task_state='preview' then
    update ar_review set phase='confirm',task_state='ready',task_snapshot=null,changed=now(),expires=now()+interval '10 minutes' where singleton;
    perform ar_prompt(true,false,'A visita aconteceu? Posso mudar a etapa do lead #41074 de Visita Agendada para *Visita Realizada*? A agenda permanece igual.'||chr(10)||'Digite SIM ou reaja com 👍 nesta mensagem. Para desistir, digite CANCELAR.');
    return;
   end if;
   if a.task_state='check' and a.expires>now()+interval '70 seconds' then
    insert into ar_stage_attempt(ticket) values(a.ticket);
    update ar_review set task_state='patch',task_snapshot=null,changed=now() where singleton;
    claim:=a.ticket;return next;return;
   end if;
   raise exception 'late';
  end if;
 exception when others then
  msg:=case when a.task_state='verify' then 'Não consegui confirmar a alteração. Confira a ficha no CV antes de repetir.'
   else 'Não consegui validar a transição no CV. Não enviei a alteração.' end;
 end;
 delete from ar_review where singleton;
 perform ar_say(msg);
end $$;

create function private.ar_stage_status(t uuid,http_code int) returns void language plpgsql set search_path=pg_catalog,private as $$
begin
 update ar_review set task_state='verify',changed=now() where singleton and origin='stage' and ticket=t and task_state='patch';
 if found then update ar_stage_attempt set code=http_code where ticket=t;end if;
end $$;
revoke all on function private.ar_stage_input(text,boolean,timestamptz),private.ar_stage_edit_tick(),private.ar_stage_status(uuid,int) from public,anon,authenticated;
do $$
declare fn text; anchor text:='if ar_task_input(body,spoken,received) then';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_turn' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'if ar_stage_input(q,spoken,received) then return;end if; '||anchor);
end $$;
-- Thumbs-up validates the exact prompt then routes through ar_answer.
do $$
declare fn text; anchor text:='if a.origin=''task'' then return ar_task_input(body,false,now());end if;';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_review_input' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 execute replace(fn,anchor,'if a.origin=''stage'' then return ar_stage_input(q,false,now());end if; '||anchor);
end $$;
