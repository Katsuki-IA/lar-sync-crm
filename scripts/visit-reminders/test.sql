begin;
create temporary table mock_visits as select * from public.agendamento where id=1649;



prepare test3 as with candidate as (
 select a.*, (a.day=(clock_timestamp() at time zone 'America/Sao_Paulo')::date) as today,
 t.today as same_body,t.tomorrow,t.checked_at
 from mock_visits a join public.lead l on l.id=a.id_lead and l.id_empresa=a.id_empresa
 join public.credentials c on c.id_empresa=a.id_empresa
 left join private.visit_templates t on t.waba=c.waba_id::text
 where a.id=$1::bigint and a.deleted_at is null and l.numero=$2::text
 and c.whatsapp_business_id::text=$3::text and to_char(a.time,'HH24"h"MI')=$4::text
 and coalesce(l.nome,'Cliente')=$5::text and to_char(a.day,'DD/MM/YYYY')=$6::text
 and a.day between (now() at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::date+1
 and a.day+a.time>(clock_timestamp() at time zone 'America/Sao_Paulo')
), claimed as (
 insert into private.visit_delivery(company,lead,appointment,visit_day,visit_time,body)
 select id_empresa,id_lead,id,day,time,replace(replace(case when today then same_body else coalesce(tomorrow,
 'Lembrete de visita amanhã às {{2}} (template lembrete_agendamento para {{1}})') end,'{{1}}',$5::text),'{{2}}',$4::text)
 from candidate where not today or (same_body is not null and checked_at>now()-interval '25 hours')
 on conflict do nothing returning *
) select id,company company_id,lead lead_id,body reminder_text,
 case when visit_day=(now() at time zone 'America/Sao_Paulo')::date then 'lembrete_agendamento_hoje' else 'lembrete_agendamento' end template_name from claimed;

prepare test5 as with accepted as (
 update private.visit_delivery d set meta_id=$3::text,cv_state=case when e.default_crm='cv' then 'pending' else 'skip' end
 from public.empresa_dados e where d.id=$5::bigint and e.id=d.company and d.meta_id is null returning d.id
), saved as (
 insert into private.ai_realtime_history(company_id,lead_id,event_key,role,body,occurred_at)
 select $1::bigint,$2::bigint,'visit-reminder:'||$3::text,'assistant',$4::text,clock_timestamp()
 where exists(select 1 from public.lead where id=$2::bigint and id_empresa=$1::bigint)
 and nullif(btrim($3::text),'') is not null and nullif(btrim($4::text),'') is not null
 on conflict(company_id,lead_id,event_key) do nothing returning *
), mirrored as (
 insert into public.n8n_chat_conversas(numero,message,time,type,id_empresa,telefone,
 conversation_key,legacy_conversation_key,wa_identity_id,wa_user_id,wa_username)
 select coalesce(l.legacy_conversation_key,l.numero||l.id_empresa::text),to_jsonb(s.body),s.occurred_at,'ai',
 l.id_empresa,l.numero,l.conversation_key,coalesce(l.legacy_conversation_key,l.numero||l.id_empresa::text),
 l.wa_identity_id,l.wa_user_id,l.wa_username from saved s
 join public.lead l on l.id=s.lead_id and l.id_empresa=s.company_id returning id
) select (select count(*) from saved) as recorded,(select count(*) from mirrored) as mirrored;;

prepare test7 as with pick as (
 select d.id,case when d.company=41 then link.cv_lead_id::text else l.id_crm::text end crm,l.numero,c.cv_crm_token token,c.cv_crm_email email,rtrim(c.cv_crm_url,'/') url
 from private.visit_delivery d join public.lead l on l.id=d.lead and l.id_empresa=d.company
 left join private.inocoop_prospect_cv_activation link on d.company=41 and link.id_empresa=d.company and link.status='completed' and link.phone_key=public.crm_phone_match_key(l.numero)
 join public.credentials c on c.id_empresa=d.company join public.empresa_dados e on e.id=d.company
 where d.cv_state='pending' and d.next_try<=now() and d.attempts<5 and e.default_crm='cv'
 and (case when d.company=41 then link.cv_lead_id::text else l.id_crm::text end) ~ '^[1-9][0-9]*$' and c.cv_crm_url ~ '^https://[a-zA-Z0-9-]+[.]cvcrm[.]com[.]br/?$'
 and nullif(c.cv_crm_token,'') is not null and nullif(c.cv_crm_email,'') is not null
 order by d.next_try limit 1 for update of d skip locked
) update private.visit_delivery d set attempts=attempts+1,next_try=now()+interval '10 minutes'
 from pick p where d.id=p.id returning d.id,d.body,d.attempts,p.crm,p.numero,p.token,p.email,p.url;


prepare test10 as update private.visit_delivery set cv_state='review' where id=$1::bigint and attempts=$2::int and cv_state='pending' returning id;


prepare test13 as update private.visit_delivery set cv_state='saved' where id=$1::bigint and cv_state='review' returning id;
prepare test14 as with released as (delete from private.visit_delivery where id=$1::bigint and meta_id is null and $2::boolean returning id) select exists(select from released) released;
do $test$
declare a record; r record; args text; today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
select l.nome,l.numero,c.whatsapp_business_id,c.waba_id into strict a from public.agendamento v join public.lead l on l.id=v.id_lead join public.credentials c on c.id_empresa=v.id_empresa where v.id=1649;
delete from private.visit_delivery where appointment=1649;
insert into private.visit_templates(waba,checked_at,today) values(a.waba_id,now(),'Olá {{1}}, tudo bem? Sua visita está marcada para hoje às {{2}}. Confirma sua presença?') on conflict(waba) do update set checked_at=now(),today=excluded.today;
update mock_visits set day=today,time='23:59' where id=1649;
args:=format('execute test3(1649,%L,%L,%L,%L,%L)',a.numero,a.whatsapp_business_id,'23h59',a.nome,to_char(today,'DD/MM/YYYY'));
execute args into r;
if r.template_name is distinct from 'lembrete_agendamento_hoje' then raise exception 'today'; end if;
execute args into r;
if r.id is not null then raise exception 'duplicate'; end if;
delete from private.visit_delivery where appointment=1649;
update private.visit_templates set today=null;
execute args into r;
if r.id is not null then raise exception 'unapproved'; end if;
update mock_visits set time='00:00' where id=1649;
execute replace(args,'23h59','00h00') into r;
if r.id is not null then raise exception 'past'; end if;
update mock_visits set day=today+1,time='23:59' where id=1649;
execute replace(args,to_char(today,'DD/MM/YYYY'),to_char(today+1,'DD/MM/YYYY')) into r;
if r.template_name is distinct from 'lembrete_agendamento' then raise exception 'tomorrow'; end if;
end $test$;
select 'ok' result;rollback;
