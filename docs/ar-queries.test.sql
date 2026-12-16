-- Run with empty queue; all test requests roll back.
begin;
do $$
declare dest text; rep text; j jsonb; k text; p int; tok uuid:=gen_random_uuid();
begin
 select destination into strict dest from private.ar_pilot;
 update private.ar_dialog set phase='confirm',ticket=tok,feedback='teste',expires=now()+interval '10 minutes' where singleton;
 if private.ar_answer('5511999900000','q-zero','menu') then raise exception 'sender';end if;
 perform private.ar_answer(dest,'q-one','Quais são meus leads parados?');
 perform private.ar_answer(dest,'q-one','Quais são meus leads parados?');
 perform private.ar_answer(dest,'q-two','mais');
 select kind,page into k,p from private.ar_queries order by id desc limit 1;
 if k is distinct from 'stale' or p<>1 or (select count(*) from private.ar_queries where kind='stale')<>2 then raise exception 'pagination';end if;
 perform private.ar_answer(dest,'q-three','Me mostra meus leads do Harmony');
 if not exists(select from private.ar_queries where kind='project' and term='harmony') then raise exception 'project';end if;
 if not exists(select from private.ar_dialog where ticket=tok and feedback='teste' and phase='confirm') then raise exception 'dialog';end if;
 perform private.ar_answer(dest,'q-four','SIM');
 if not exists(select from private.ar_dialog where ticket=tok and phase='read') then raise exception 'confirmation';end if;
 foreach k in array array['Quem preciso ligar hoje?','Quais são minhas visitas da semana?','Quem preciso atender hoje?','Como está meu desempenho?','Meus leads novos','Mais de 30 dias'] loop
  perform private.ar_ask(k,'done');
 end loop;
 if (select array_agg(kind order by id) from private.ar_queries)<>array['stale','stale','project','returns','visits','today','metrics','new','critical'] then raise exception 'routes';end if;
 select jsonb_agg(jsonb_build_object('idlead',i,'nome','Cliente '||i,'situacao',jsonb_build_object('id',case when i=13 then 6 else 4 end,'nome','Em atendimento'),
  'corretor',jsonb_build_object('id',case when i=14 then 1 else 318 end),'interacao','[{"data_cad":"2026-12-01"}]'::jsonb,
  'tarefa',case when i=1 then '[{"nome":"Visita. Lead #1, X","data":"2026-12-17 14:00:00"},{"nome":"Tarefa","data":"2026-12-16 14:00:00","data_cancelamento":"2026-12-12"}]'::jsonb end))
 into j from generate_series(1,14) i;
 rep:=private.ar_query_text(j,'stale',null,1,'2026-12-16 12:00');
 if rep not like '%12 lead(s)%' or rep like '%Cliente 13%' or rep like '%Cliente 14%' or rep not like '%Cliente 11%' then raise exception 'scope';end if;
 if private.ar_query_text(j,'visits',null,0,'2026-12-16 12:00') not like '%17/12 14:00%' or private.ar_query_text(j,'returns',null,0,'2026-12-16 12:00') not like '%0 lead(s)%' then raise exception 'agenda';end if;
 insert into net._http_response(id,status_code,content) values(-3180917,200,jsonb_build_object('codigo',200,'total',14,'offset',0,'leads',j)::text);
 update private.ar_queries set requests=array[-3180917] where answered is null;
 perform private.ar_query_tick();
 if not exists(select from private.ar_queries where error='scope') then raise exception 'foreign broker';end if;
end $$;
select true passed;
rollback;
