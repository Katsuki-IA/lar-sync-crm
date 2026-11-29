CREATE OR REPLACE FUNCTION private.kp_handoff_presented(p_contact uuid, p_reply text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c private.kp_contacts;r private.kp_replies;cfg private.kp_companies;
begin
 select * into c from private.kp_contacts where id=p_contact for update;
 select * into r from private.kp_replies where id=p_reply and contact_id=c.id;
 if c.id_empresa not in (35,36) or c.status<>'answered' or r.id is null
 or r.generation<>c.generation or r.status<>'done' or r.decision not in ('response_received','interested')
 or c.last_reply_id is distinct from r.id then return false;end if;
 select * into cfg from private.kp_companies where id_empresa=c.id_empresa;
 if not cfg.enabled then return false;end if;
 perform 1 from public.lead where id=c.legacy_lead_id and id_empresa=c.id_empresa for update;
 if exists(select 1 from public.lead where id=c.legacy_lead_id and (atendimento_humano or wa_conversation_assigned_to is not null)) then return false;end if;
 update private.kp_contacts set status='human' where id=c.id;
 update public.lead set atendimento_humano=true,atendimento_humano_desde=clock_timestamp(),status='desativado' where id=c.legacy_lead_id and id_empresa=c.id_empresa;
 if cfg.interested_stage_id is not null then
  if not exists(select 1 from public.crm_stages where id=cfg.interested_stage_id and id_empresa=c.id_empresa and ativo) then raise exception 'Invalid handoff stage';end if;
  update public.crm_leads set crm_stage_id=cfg.interested_stage_id where id=c.crm_lead_id and id_empresa=c.id_empresa;
 end if;
 insert into private.kp_handoffs(contact_id,reply_id) values(c.id,r.id) on conflict(contact_id) do nothing;
 update private.kp_handoffs h set reply_id=r.id,status='pending',created_at=clock_timestamp(),seen_at=null,
  notice_state='pending',notice_token=null,notice_started_at=null,notice_provider_id=null,notice_error=null
 where h.contact_id=c.id and h.reply_id<>r.id and h.notice_state<>'sending'
 and exists(select 1 from private.kp_resume_requests rr where rr.contact_id=c.id and rr.created_at>h.created_at and r.created_at>rr.created_at);
 
 return true;
end $function$;

CREATE OR REPLACE FUNCTION private.kp_apply_reply(p_id text, p_token uuid, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r private.kp_replies;c private.kp_contacts;cfg private.kp_companies;newstep int;msg text;
begin
 select co.* into c from private.kp_contacts co join private.kp_replies rp on rp.contact_id=co.id where rp.id=p_id for update of co;
 select * into r from private.kp_replies where id=p_id for update;
 if not found or r.token is distinct from p_token or p_token is null then raise exception 'Invalid reply token';end if;
 if r.status='done' then return jsonb_build_object('duplicate',true);end if;
 if r.status<>'processing' or c.generation<>r.generation or c.status<>'answered' then
  update private.kp_replies set status='stale' where id=r.id;return jsonb_build_object('stale',true);
 end if;
 if exists(select 1 from public.lead where id=c.legacy_lead_id and (atendimento_humano or wa_conversation_assigned_to is not null)) then
  update private.kp_contacts set status='human' where id=c.id;update private.kp_replies set status='done',decision='human' where id=r.id;return jsonb_build_object('human',true);
 end if;
 select * into cfg from private.kp_companies where id_empresa=c.id_empresa;
 if not cfg.enabled then raise exception 'Campaign paused';end if;
 if p_action in ('response_received','interested','identity_confirmed','automatic','wrong_person') then
  update private.kp_replies set status='done',decision='response_received' where id=r.id;
  perform private.kp_handoff_presented(c.id,r.id);
  return jsonb_build_object('action',p_action,'contact_id',c.id);
 elsif p_action='declined' then
  update private.kp_contacts set status='declined' where id=c.id;
  newstep:=5;msg:='Tudo bem'||case when nullif(btrim(c.name),'') is not null then ', '||btrim(c.name) else '' end||'! Agradeço pelo retorno e pela atenção. Tenha um ótimo dia!';
 elsif p_action='opt_out' then
  update private.kp_contacts set status='stopped' where id=c.id;
 else
  update private.kp_contacts set status='review' where id=c.id;
 end if;
 if newstep is not null then
  insert into private.kp_jobs(contact_id,step,due_at,generation,body) values(c.id,newstep,clock_timestamp(),c.generation,msg) on conflict do nothing;
 end if;
 update private.kp_replies set status='done',decision=p_action where id=r.id;
 return jsonb_build_object('action',p_action,'contact_id',c.id);
end $function$;
