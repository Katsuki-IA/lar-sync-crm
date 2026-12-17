-- Run in an isolated transaction, including pg_net requests.
begin;
do $$
declare d date:=(now() at time zone 'America/Sao_Paulo')::date; a jsonb; rep record; prev bigint[]; req bigint;
begin
 select jsonb_agg(jsonb_build_object('idlead',g,'corretor',jsonb_build_object('id',case when g=16 then 7 else 318 end),
 'nome','Cliente '||g,'telefone',case when g=13 then '+55 (41) 99999-1234' end,
 'situacao',jsonb_build_object('id',case g when 13 then 2 when 14 then 3 when 15 then 6 else 4 end),
 'interacao',jsonb_build_array(jsonb_build_object('data_cad',d-case g when 1 then 7 when 2 then 30 else 31+g end)),
 'tarefa',case when g=1 then jsonb_build_array(jsonb_build_object('nome','Visita. Lead #1, Teste','data',d+time '14:00'),
 jsonb_build_object('nome','Tarefa','data',d+time '13:00','data_cancelamento','cancelado')) end))
 into a from generate_series(1,16) g;
 select * into rep from private.ar_daily_summary(a,d+time '08:15');
 if rep.active<>13 or cardinality(rep.highlights)<>10 or rep.highlights[1]<>13 or rep.highlights[2]<>12
 or rep.msg not like '%Fora da carteira ativa, 1 em Venda realizada e 1 em Descartado.%'
 or rep.msg not like '%8 a 30 dias: 1%' or rep.msg not like '%Registro há até 7 dias: 1%'
 or rep.msg not like '%revisar os 11 casos%https://wa.me/5541999991234%' or rep.msg ~ '[📥✅🟡🔴⚪💬—]'
 or rep.msg like '%Cliente 16%' then raise exception 'priorities';end if;
 select * into strict rep from private.ar_daily_summary(a,d+time '08:15') offset 1;
 if rep.highlights<>array[3]::bigint[] or rep.msg not like '%Parte 2 de 2%Telefone indisponível%' then raise exception 'continuation';end if;
 delete from private.ar_daily_extra where day=d;
 insert into net._http_response(id,status_code,content) values(-3180815,200,
 jsonb_build_object('codigo',200,'total',17,'offset',0,'leads',a)::text);
 insert into private.ar_daily_run(day,requests) values(d,array[-3180815])
 on conflict(day) do update set requests=excluded.requests,started=now(),sent_id=null,error=null;
 if private.ar_daily_tick(true)<>'failed' then raise exception 'incomplete page';end if;
 update net._http_response set content=jsonb_build_object('codigo',200,'total',16,'offset',0,'leads',a)::text where id=-3180815;
 update private.ar_daily_run set error=null where day=d;
 if private.ar_daily_tick(true)<>'failed' then raise exception 'foreign broker';end if;
 update net._http_response set content=jsonb_build_object('codigo',200,'total',15,'offset',0,'leads',a-15)::text where id=-3180815;
 update private.ar_daily_run set error=null where day=d;
 if private.ar_daily_tick(true)<>'queued' then raise exception 'queue';end if;
 select sent_id into strict req from private.ar_daily_run where day=d;
 if not exists(select from net.http_request_queue h,private.ar_pilot p where h.id=req
 and convert_from(h.body,'UTF8')::jsonb->>'number'=p.destination) then raise exception 'recipient';end if;
 if private.ar_daily_tick(true)<>'already queued' then raise exception 'duplicate';end if;
 if (select count(*) from private.ar_daily_extra where day=d and part=2)<>1 then raise exception 'missing part';end if;
end $$;
select true passed;
rollback;
