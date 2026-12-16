-- Isolated pilot before first dispatch. Roll back all pg_net calls.
begin;
do $$
declare j jsonb; rep record; d date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 select jsonb_agg(jsonb_build_object('idlead',9000000+i,'nome','Teste','telefone','41999999999',
 'corretor',jsonb_build_object('id',case when i=6 then 321 else 318 end),
 'situacao',jsonb_build_object('id',case when i=7 then 6 when i=8 then 3 when i=9 then 2 else 4 end),
 'interacao',jsonb_build_array(jsonb_build_object('data_cad',case when i=10 then 'erro' else (d-age_days)::text end)),
 'tarefa',case when i=11 then jsonb_build_array(jsonb_build_object('data',d+1)) end))
 into j from unnest(array[7,8,31,32,33,90,90,90,90,90,90]) with ordinality x(age_days,i);
 select * into rep from private.ar_stale_summary(j,d::timestamp);
 if rep.highlights is distinct from array[9000005,9000004,9000003]::bigint[] or regexp_count(rep.msg,'wa.me/')<>3 then raise exception 'selection';end if;
 insert into private.ar_stale_run(day,requests,highlights) values(d-6,'{}',rep.highlights);
 select * into rep from private.ar_stale_summary(j,d::timestamp);
 if rep.highlights is distinct from array[9000002]::bigint[] then raise exception 'cooldown';end if;
 select * into rep from private.ar_stale_summary('[]',d::timestamp);
 if rep.active<>0 then raise exception 'empty';end if;
 if extract(isodow from d)<=5 then
  insert into net._http_response(id,status_code,content) values(-3181400,200,jsonb_build_object('codigo',200,'total',5,'offset',0,'leads',jsonb_path_query_array(j,'$[0 to 4]'))::text);
  insert into private.ar_stale_run(day,requests) values(d,array[-3181400]);
  if private.ar_stale_tick(true)<>'queued' or private.ar_stale_tick(true)<>'already queued' then raise exception 'dispatch';end if;
 end if;
end $$;
select true passed;
rollback;
