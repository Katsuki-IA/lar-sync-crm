-- Integration checks for an environment with a failed pre-dispatch job.
-- Run as database owner without a signed-in session. All fixtures roll back.
begin;
-- Run inside a transaction and roll back. No external requests.
do $test$
declare
  sample private.unconfirmed_qualifications;
  test_id uuid:=gen_random_uuid();
  denied boolean:=false;
  n integer;
begin
  select * into strict sample from private.unconfirmed_qualifications where can_retry and private.qualified_recovery_group(company_id,lead_id) is not null limit 1;
  select count(*) into n from private.qualified_delivery_issues;
  perform private.audit_qualified_delivery();
  assert n=(select count(*) from private.qualified_delivery_issues),'duplicate inbox items';
  begin
    perform public.hub_recover_qualification_silently(test_id);
  exception when raise_exception then denied:=sqlerrm like 'Apenas o superadmin%'; end;
  assert denied,'recovery must reject unauthenticated calls';
  assert not has_function_privilege('anon','public.hub_qualification_inbox()','execute');
  assert not exists(select 1 from private.unconfirmed_qualifications where lead_id in
    (select lead_id from public.crm_external_crm_send_logs where status='sent'));
  delete from private.qualified_delivery_issues where lead_id=sample.lead_id;
  insert into public.crm_external_dispatch_queue(id,id_empresa,crm_lead_id,trigger_type,trigger_reference,scheduled_at,status,attempts,max_attempts,payload)
    values(test_id,sample.company_id,sample.lead_id,'qualified','qualification',now(),'failed',3,3,'{"enforceQualificationRule":true}');
  assert exists(select 1 from private.qualified_delivery_issues where lead_id=sample.lead_id),'failure not detected';
  insert into private.qualified_silent_recoveries values(test_id,gen_random_uuid(),now(),'test',3);
  update public.crm_external_dispatch_queue set status='sent' where id=test_id;
  insert into private.qualified_whatsapp_alerts(dispatch_id,id_empresa,crm_lead_id) values(test_id,sample.company_id,sample.lead_id);
  assert not exists(select 1 from private.qualified_whatsapp_alerts where dispatch_id=test_id),'silent alert leaked';
  assert not exists(select 1 from private.unconfirmed_qualifications where lead_id=sample.lead_id),'confirmed item visible';
  assert not has_function_privilege('anon','public.hub_recover_qualification_with_alert(uuid)','execute');
  update private.qualified_silent_recoveries set requested_group=private.qualified_recovery_group(sample.company_id,sample.lead_id)
    where dispatch_id=test_id;
  update public.crm_external_dispatch_queue set status='failed' where id=test_id;
  assert not exists(select 1 from private.qualified_whatsapp_alerts where dispatch_id=test_id),'premature alert';
  update public.crm_external_dispatch_queue set status='sent' where id=test_id;
  assert (select count(*)=1 from private.qualified_whatsapp_alerts where dispatch_id=test_id and status='pending'),'missing group alert';
  delete from private.qualified_whatsapp_alerts where dispatch_id=test_id;
  delete from private.qualified_silent_recoveries where dispatch_id=test_id;
  insert into private.qualified_whatsapp_alerts(dispatch_id,id_empresa,crm_lead_id) values(test_id,sample.company_id,sample.lead_id);
  assert exists(select 1 from private.qualified_whatsapp_alerts where dispatch_id=test_id),'ordinary alert blocked';
end $test$;
rollback;
