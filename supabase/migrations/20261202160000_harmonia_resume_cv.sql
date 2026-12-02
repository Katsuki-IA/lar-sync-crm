-- Reconcile CV only after a fresh inbound commercial interaction has been assessed.
-- Keep one pending intent per operational lead. Newly received refusals supersede it.
create table private.harmonia_cv_resume (
  lead_id bigint primary key references public.lead(id) on delete cascade,
  company_id bigint not null check (company_id in (2,23,30)),
  revision bigint not null,
  phase text not null default 'lookup' check (phase in ('lookup','reading','writing','done','skipped','failed')),
  due_at timestamptz not null default now(),
  request_id bigint,
  writes integer not null default 0,
  failures integer not null default 0,
  detail text
);
revoke all on private.harmonia_cv_resume from public, anon, authenticated;
create index harmonia_cv_resume_due on private.harmonia_cv_resume(due_at)
  where phase in ('lookup','reading','writing');

create function private.harmonia_enqueue_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.company_id not in (2,23,30) then return new; end if;
  if new.event in ('withdrawal','opt_out','wrong_contact','unrelated') then
    update private.harmonia_cv_resume set phase='skipped',detail=new.event,revision=new.revision
      where lead_id=new.lead_id and revision<new.revision;
  elsif new.event in ('information','purchase_plan','simulation','visit','broker','schedule_only') then
    insert into private.harmonia_cv_resume(lead_id,company_id,revision,due_at)
      values(new.lead_id,new.company_id,new.revision,now()+interval '1 minute')
      on conflict (lead_id) do update set revision=excluded.revision, phase='lookup',
        due_at=excluded.due_at, detail=null, request_id=null,writes=0,failures=0
      where private.harmonia_cv_resume.revision<excluded.revision;
  end if;
  return new;
end $$;
create trigger harmonia_enqueue_reply after insert on private.qualification_v3_audit
  for each row execute function private.harmonia_enqueue_reply();

create function private.harmonia_process_resume(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  j private.harmonia_cv_resume; l public.lead; s public.steps_cv_crm;
  c public.credentials; response net._http_response; cv jsonb; body jsonb; headers jsonb;
  stage integer; req bigint; phone text; local_phone text; why text;
  endpoint constant text := 'https://harmonia.cvcrm.com.br/api/v1/comercial/leads';
begin
  -- Same lock order as the inbound qualification writer.
  select * into l from public.lead where id=p_id for update;
  select * into j from private.harmonia_cv_resume where lead_id=p_id and due_at<=now()
    and phase in ('lookup','reading','writing') for update;
  if not found then return; end if;
  if l.id_empresa is distinct from j.company_id or l.status not in ('ativo','desativado')
    or l.status is null or coalesce(l.atendimento_humano,false) or l.wa_conversation_assigned_to is not null
    or public.wa_marketing_is_opted_out(l.id_empresa,null,l.numero)
    or exists(select 1 from public.agendamento where id_lead=l.id and deleted_at is null)
    or exists(select 1 from private.qualification_v3_audit a where a.lead_id=l.id and a.event='opt_out'
      and not exists(select 1 from private.qualification_v3_audit later where later.lead_id=l.id
        and later.revision>a.revision and later.event in ('purchase_plan','simulation','visit','broker')))
    then why:='protected contact or active visit'; end if;
  if exists(select 1 from private.qualification_v3_state s0 where s0.lead_id=l.id and
       s0.revision is distinct from s0.assessed_revision) then
    update private.harmonia_cv_resume set due_at=now()+interval '1 minute' where lead_id=p_id;
    return;
  end if;
  if l.id_empresa=30 and l.qualificado=1 then why:='Morada qualified handoff'; end if;
  if why is not null then
    update private.harmonia_cv_resume set phase='skipped',detail=why where lead_id=p_id;
    return;
  end if;
  if l.id_crm is null or l.id_crm !~ '^[1-9][0-9]*$' then raise exception 'missing CV link'; end if;
  select * into strict s from public.steps_cv_crm where id_empresa=l.id_empresa;
  select * into strict c from public.credentials where id_empresa=l.id_empresa
    and rtrim(cv_crm_url,'/')='https://harmonia.cvcrm.com.br';
  headers:=jsonb_build_object('email',c.cv_crm_email,'token',c.cv_crm_token,'Content-Type','application/json','origemcv','gestor');
  if j.phase in ('reading','writing') then
    select * into response from net._http_response where id=j.request_id;
    if not found then
      if now()-j.due_at>interval '3 minutes' then raise exception 'CV receipt missing'; end if;
      return;
    end if;
    if response.status_code is null or response.status_code not between 200 and 299 or response.timed_out
      then raise exception 'CV HTTP %',coalesce(response.status_code::text,'timeout'); end if;
  end if;
  if j.phase in ('lookup','writing') then
    req:=net.http_get(endpoint,jsonb_build_object('idlead',l.id_crm),headers,10000);
    update private.harmonia_cv_resume set phase='reading',request_id=req,due_at=now() where lead_id=p_id;
    return;
  end if;
  body:=response.content::jsonb;
  cv:=body#>'{leads,0}';
  if jsonb_array_length(body->'leads') is distinct from 1 or cv->>'idlead' is distinct from l.id_crm
    then raise exception 'CV identity mismatch'; end if;
  phone:=regexp_replace(coalesce(cv->>'telefone',''),'[^0-9]','','g');
  local_phone:=regexp_replace(coalesce(l.numero,''),'[^0-9]','','g');
  if length(phone)<10 or regexp_replace(phone,'^(55[0-9]{2})9([0-9]{8})$','\1\2')
       <>regexp_replace(local_phone,'^(55[0-9]{2})9([0-9]{8})$','\1\2')
    then raise exception 'CV phone mismatch'; end if;
  stage:=(cv#>>'{situacao,id}')::integer;
  if stage is null or stage not in (s.base,s.lost,s.responded)
     or nullif(cv#>>'{corretor,id}','') is not null or nullif(cv#>>'{imobiliaria,id}','') is not null then
    update private.harmonia_cv_resume set phase='skipped',detail='advanced stage or assigned team' where lead_id=p_id;
    return;
  end if;
  if stage=s.responded then
    -- Preserve an open cadence's cursor, including the already delivered follow-ups.
    update public.lead set status='ativo',
      etapa_conversa=coalesce((select e.next_step_order from public.followup_enrollments_v2 e
        where e.lead_id=p_id and e.status='active' order by e.updated_at desc limit 1),etapa_conversa)
      where id=p_id and status='desativado' and j.writes>0;
    update private.harmonia_cv_resume set phase='done',detail='responded confirmed',due_at=now() where lead_id=p_id;
    return;
  end if;
  if j.writes>=4 then raise exception 'CV did not confirm target stage'; end if;
  -- CV reopens a discarded record in base. Read back before the second transition.
  body:=jsonb_build_object('idlead',l.id_crm::bigint,'nome',cv->>'nome','telefone',phone,'email',cv->>'email',
    'idsituacao',case when stage=s.lost then s.base else s.responded end,
    'reativar_lead',stage=s.lost,'permitir_alteracao',true,'permitir_trocar_atendente',false,
    'converter',false,'pausar_hook',true,'ignorar_email',true);
  req:=net.http_post(endpoint,body,'{}',headers,10000);
  update private.harmonia_cv_resume set phase='writing',writes=writes+1,request_id=req,due_at=now() where lead_id=p_id;
exception when others then
  update private.harmonia_cv_resume set failures=failures+1,
    phase=case when failures>=5 or writes>=4 then 'failed' else 'lookup' end,
    detail=left(sqlerrm,160),due_at=now()+interval '1 minute' * (1+failures)
    where lead_id=p_id;
end $$;

revoke all on function private.harmonia_process_resume(bigint),private.harmonia_enqueue_reply() from public,anon,authenticated;
select cron.schedule('harmonia-resume-cv','30 seconds',$job$
  select private.harmonia_process_resume(lead_id) from (
    select lead_id from private.harmonia_cv_resume where phase in ('lookup','reading','writing')
      and due_at<=now() order by due_at,lead_id limit 60
  ) pending;
$job$);
