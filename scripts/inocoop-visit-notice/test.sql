begin;
create temp table test_visit as select 1 id,25 id_empresa,7 id_lead,3 id_empreendimento,current_date+1 as day,time '15:00' as time,null::timestamptz deleted_at;
create temp table test_delivery as select 2 id,25 company,7 lead,1 appointment,current_date+1 visit_day,time '15:00' visit_time,'abc' meta_id,'pending' cv_state;
create temp table test_lead as select 7 id,25 id_empresa,'Teste' nome,'5500000000000' numero;
create temp table test_company as select 25 id,'123@g.us' id_group;
create temp table test_project as select 3 id,25 id_empresa,'Residencial' nome;
create temp table test_notice (delivery_id bigint primary key,appointment bigint,visit_day date,visit_time time,unique(appointment,visit_day,visit_time));
create temp table test_history as select 25 company_id,7 lead_id,'visit-reminder:abc' event_key,'assistant' role,now()-interval '5 minutes' occurred_at,'Confirma?' body;
insert into test_history values (25,7,'in:1','user',now()-interval '2 minutes','Sim!');
create temp view test_candidates as
select d.id delivery_id,a.id appointment,a.day visit_day,a.time visit_time,
 e.id_group destination,l.nome visitor,l.numero phone,p.nome project
from test_delivery d
join test_visit a on a.id=d.appointment and a.id_empresa=d.company and a.id_lead=d.lead
 and a.day=d.visit_day and a.time=d.visit_time and a.deleted_at is null
join test_lead l on l.id=d.lead and l.id_empresa=d.company
join test_company e on e.id=d.company
left join test_project p on p.id=a.id_empreendimento and p.id_empresa=d.company
join test_history h on h.company_id=d.company and h.lead_id=d.lead
 and h.event_key='visit-reminder:'||d.meta_id and h.role='assistant'
cross join lateral (
 select min(m.occurred_at) filter(where m.role='assistant') next_out,
 max(m.occurred_at) filter(where m.role='user') last_in
 from test_history m where m.company_id=d.company and m.lead_id=d.lead and m.occurred_at>h.occurred_at
) bound
cross join lateral (
 select string_agg(m.body,' ' order by m.occurred_at,m.event_key) reply
 from test_history m where m.company_id=d.company and m.lead_id=d.lead
 and m.role='user' and m.occurred_at>h.occurred_at and (bound.next_out is null or m.occurred_at<bound.next_out)
) turn
where d.company=25 and d.meta_id is not null and d.cv_state is distinct from 'legacy'
 and e.id_group ~ '^[0-9-]+@g[.]us$'
 and d.visit_day+d.visit_time > (now() at time zone 'America/Sao_Paulo')
 and bound.last_in between now()-interval '15 minutes' and now()-interval '25 seconds'
 and not exists(select 1 from test_history x where x.company_id=d.company and x.lead_id=d.lead and x.role='user' and x.occurred_at>bound.next_out and not private.inocoop_visit_yes(x.body) and lower(trim(x.body)) !~ '^(obrigad[oa]|valeu|ok|até lá)[!. ]*$')
 and private.inocoop_visit_yes(turn.reply)
 and not exists(select 1 from test_notice n where n.appointment=d.appointment and n.visit_day=d.visit_day and n.visit_time=d.visit_time)
 and not exists(select 1 from test_visit b where b.id_empresa=25 and b.id_lead=d.lead and b.id<>a.id and b.deleted_at is null and b.day in (a.day,a.day-1,a.day+1) and b.day+b.time>(now() at time zone 'America/Sao_Paulo'));
do $test$
declare s text;
begin
foreach s in array array['Sim!','Olá, bom dia! Confirmo sim','Estarei lá','Sim, vou','Pode confirmar','✅','Confirmo minha presença','Sim, obrigado!','Vou sim','Confirmado'] loop
 if not private.inocoop_visit_yes(s) then raise exception 'missed %',s; end if;
end loop;
foreach s in array array['não','ok','talvez','sim, mas preciso remarcar','Sim?','não confirmo','vou tentar','sim se der','qual o endereço?','não vou','pode cancelar','sim, não posso ir'] loop
 if private.inocoop_visit_yes(s) then raise exception 'false positive %',s; end if;
end loop;
if (select count(*) from test_candidates)<>1 then raise exception 'positive'; end if;
update test_visit set deleted_at=now();
if exists(select from test_candidates) then raise exception 'deleted'; end if;
update test_visit set deleted_at=null,time='14:00';
if exists(select from test_candidates) then raise exception 'moved'; end if;
update test_visit set time='15:00';
insert into test_history values (25,7,'out:1','assistant',now()-interval '3 minutes','Outra pergunta?');
if exists(select from test_candidates) then raise exception 'other question'; end if;
delete from test_history where event_key='out:1';
update test_company set id=41;update test_visit set id_empresa=41;update test_lead set id_empresa=41;update test_delivery set company=41;update test_history set company_id=41;
if exists(select from test_candidates) then raise exception 'company'; end if;
update test_company set id=25;update test_visit set id_empresa=25;update test_lead set id_empresa=25;update test_delivery set company=25;update test_history set company_id=25;
end $test$;
with candidate as materialized (
 select * from test_candidates order by visit_day,visit_time limit 1
), reserved as (
 insert into test_notice(delivery_id,appointment,visit_day,visit_time)
 select delivery_id,appointment,visit_day,visit_time from candidate on conflict do nothing returning delivery_id
)
select c.delivery_id,c.destination,c.visitor,c.phone,c.project,
 to_char(c.visit_day,'DD/MM/YYYY') as day,to_char(c.visit_time,'HH24:MI') as hour
from candidate c join reserved using(delivery_id);
do $test$ begin if exists(select from test_candidates) or (select count(*) from test_notice)<>1 then raise exception 'duplicate';end if;end $test$;
select 'passed' as tests;rollback;
