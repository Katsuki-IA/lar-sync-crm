-- Viamão: use each project's broker queue for an undelivered no-reply follow-up.
insert into public.crm_lead_dispatch_stage_overrides
  (id_empresa,id_empreendimento,cv_distribution_queue_blocked_send_id)
values (23,40,'25'),(23,42,'8'),(23,41,'16')
on conflict (id_empresa,id_empreendimento) do update
set cv_distribution_queue_blocked_send_id=excluded.cv_distribution_queue_blocked_send_id,updated_at=now();

create table private.viamao_blocked_handoffs (
  dispatch_id bigint primary key references public.followup_dispatches_v2(id),
  phase text not null default 'lookup' check(phase in ('lookup','reading','submitted','verifying','assigned','skipped','review')),
  request_id bigint, requested_at timestamptz, queue_id integer, broker_id text, detail text
);
revoke all on private.viamao_blocked_handoffs from public,anon,authenticated;
create index viamao_blocked_pending on private.viamao_blocked_handoffs(dispatch_id)
  where phase in ('lookup','reading','submitted','verifying');

create function private.viamao_enqueue_blocked() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.id_empresa=23 and new.status='completed' and new.event_type='failed' and new.metadata->>'error_code'='131049' then
    insert into private.viamao_blocked_handoffs(dispatch_id)
    select d.id from public.followup_dispatches_v2 d where d.id=new.dispatch_id and d.id_empresa=23
      and d.conversation_context='no_reply' and not d.dry_run and d.id_empreendimento in(40,41,42)
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger viamao_enqueue_blocked after insert or update of status on public.followup_crm_events_v2
  for each row execute function private.viamao_enqueue_blocked();

create function private.viamao_process_blocked(p_dispatch bigint) returns void
language plpgsql security definer set search_path='' as $$
declare
 j private.viamao_blocked_handoffs; d public.followup_dispatches_v2; l public.lead;
 c public.credentials; queue integer; project text; resp net._http_response; b jsonb; cv jsonb;
 req bigint; headers jsonb; phone text; broker text;
 endpoint constant text:='https://harmonia.cvcrm.com.br/api/v1/comercial/leads';
begin
 select * into strict j from private.viamao_blocked_handoffs where dispatch_id=p_dispatch for update;
 if j.phase not in ('lookup','reading','submitted','verifying') then return; end if;
 select * into strict d from public.followup_dispatches_v2 where id=p_dispatch and id_empresa=23;
 select * into strict l from public.lead where id=d.lead_id and id_empresa=23;
 select e.cv_id_empreendimento,o.cv_distribution_queue_blocked_send_id::integer into strict project,queue
 from public.empreendimento e join public.crm_lead_dispatch_stage_overrides o on o.id_empresa=e.id_empresa and o.id_empreendimento=e.id
 where e.id_empresa=23 and e.id=d.id_empreendimento and e.id in(40,41,42);
 if queue is null or nullif(l.id_crm,'') is null then raise exception 'missing queue or lead link'; end if;
 select * into strict c from public.credentials where id_empresa=23 and rtrim(cv_crm_url,'/')='https://harmonia.cvcrm.com.br';
 headers:=jsonb_build_object('email',c.cv_crm_email,'token',c.cv_crm_token,'origemcv','gestor','Content-Type','application/json');
 if j.phase<>'lookup' then
   select * into resp from net._http_response where id=j.request_id;
   if not found then
     if now()-j.requested_at>interval '5 minutes' then raise exception 'CV receipt missing; verify before retry'; end if;
     return;
   end if;
   if resp.status_code is null or resp.status_code not between 200 and 299 then raise exception 'CV HTTP %',resp.status_code; end if;
   b:=resp.content::jsonb;
 end if;
 if j.phase in ('lookup','submitted') then
   if j.phase='submitted' and ((b->>'sucesso') is distinct from 'true' or b->>'id' is distinct from l.id_crm) then
      raise exception 'CV did not acknowledge handoff'; end if;
   req:=net.http_get(endpoint,jsonb_build_object('idlead',l.id_crm),headers,10000);
   update private.viamao_blocked_handoffs set phase=case when j.phase='lookup' then 'reading' else 'verifying' end,
     request_id=req,requested_at=now() where dispatch_id=p_dispatch;
   return;
 end if;
 cv:=b#>'{leads,0}';phone:=regexp_replace(coalesce(cv->>'telefone',''),'[^0-9]','','g');
 if jsonb_array_length(b->'leads') is distinct from 1 or cv->>'idlead' is distinct from l.id_crm or length(phone)<10
   or phone<>regexp_replace(l.numero,'[^0-9]','','g') then raise exception 'CV identity mismatch'; end if;
 broker:=nullif(cv#>>'{corretor,id}','');
 if j.phase='verifying' then
    if broker is null then raise exception 'CV accepted queue but no broker confirmed'; end if;
    update private.viamao_blocked_handoffs set phase='assigned',broker_id=broker,detail='broker confirmed in CV' where dispatch_id=p_dispatch;
    update public.followup_enrollments_v2 set status='paused',updated_at=now(),cancellation_reason='Encaminhado ao corretor após falha Meta 131049'
      where id=d.enrollment_id and status='active';
    return;
 end if;
 if broker is not null or cv#>>'{imobiliaria,id}' is not null or coalesce(cv#>>'{situacao,id}','') not in ('1','4')
   or cv->>'empreendimentosId' is distinct from project or coalesce(l.empreendimento_em_foco_id,l.id_empreendimento)<>d.id_empreendimento
   or l.status is distinct from 'ativo' or l.atendimento_humano or l.wa_conversation_assigned_to is not null
   or exists(select from public.agendamento where id_lead=l.id and deleted_at is null)
   or exists(select from private.qualification_v3_audit where company_id=23 and lead_id=l.id and message_at>=d.created_at)
   or public.wa_marketing_is_opted_out(23,null,l.numero) then
   update private.viamao_blocked_handoffs set phase='skipped',detail='ownership, project, stage or contact changed' where dispatch_id=p_dispatch;return;
 end if;
 req:=net.http_post(endpoint,jsonb_build_object('idlead',l.id_crm::bigint,'nome',cv->>'nome','email',cv->>'email','telefone',phone,
    'permitir_alteracao',true,'idsituacao',2,'idfila_distribuicao_leads',queue,'forcar_distribuicao_lead',true),
    '{}',headers,10000);
 update private.viamao_blocked_handoffs set phase='submitted',request_id=req,queue_id=queue,requested_at=now() where dispatch_id=p_dispatch;
exception when others then
 update private.viamao_blocked_handoffs set phase='review',detail=left(sqlerrm,180) where dispatch_id=p_dispatch;
end $$;
revoke all on function private.viamao_process_blocked(bigint),private.viamao_enqueue_blocked() from public,anon,authenticated;
select cron.schedule('viamao-cv-blocked-handoffs','30 seconds',$job$
 select private.viamao_process_blocked(dispatch_id) from (
 select dispatch_id from private.viamao_blocked_handoffs where phase in ('lookup','reading','submitted','verifying')
 order by dispatch_id limit 30) pending;
$job$);
