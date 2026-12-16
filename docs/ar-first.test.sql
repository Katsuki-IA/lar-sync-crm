-- Run inside a rollback-only transaction. No requests leave pg_net.
begin;
do $$
declare w private.ar_first_watch; l jsonb; f text; k int; before_count int;
begin
 if private.ar_business_due('2026-12-18 17:50-03',30)<>'2026-12-21 08:20-03'::timestamptz
 or private.ar_business_due('2026-12-18 17:50-03',120)<>'2026-12-21 09:50-03'::timestamptz
 or private.ar_business_due('2026-12-19 09:00-03',30)<>'2026-12-21 08:30-03'::timestamptz
 or private.ar_business_due('2026-12-16 17:30-03',30)<>'2026-12-17 08:00-03'::timestamptz
 then raise exception 'hours';end if;
 perform private.ar_first_register(-101,900000001,318,4,now()-interval '30 minutes');
 select * into strict w from private.ar_first_watch where assignment=-101;
 l:='{"idlead":900000001,"corretor":{"id":318},"situacao":{"id":4},"nome":"Simulado"}';
 if private.ar_first_check(l,w)<>'pending'
 or private.ar_first_check(l||'{"corretor":{"id":317}}',w)<>'transferred'
 or private.ar_first_check(l||'{"situacao":{"id":6}}',w)<>'stage_changed'
 or private.ar_first_check(l||'{"tarefa":[{"data_cad":"invalid"}]}',w)<>'uncertain'
 or private.ar_first_check(l||jsonb_build_object('interacao',jsonb_build_array(jsonb_build_object('data_cad',now() at time zone 'America/Sao_Paulo'))),w)<>'updated'
 then raise exception 'guard';end if;
 perform private.ar_first_register(-102,900000001,317,4,now());
 if not exists(select from private.ar_first_watch where assignment=-101 and outcome='reassigned') then raise exception 'reassignment';end if;
 -- Exercise the actual assignment hook using a fixture, then both checks.
 if extract(isodow from now() at time zone 'America/Sao_Paulo')<=5 and
 (now() at time zone 'America/Sao_Paulo')::time between time '08:00' and time '17:59:59' then
  update private.ar_first_watch set outcome='fixture' where outcome is null;
  update private.ar_dialog set phase='done' where singleton;
  insert into net._http_response(id,status_code,content)
   select g,200,jsonb_build_object('total',1,'leads',jsonb_build_array(l))::text from generate_series(-19003,-19001) g;
  insert into private.ar_event(lead,request_id) values(900000001,-19001);
  perform private.ar_process();
  select * into strict w from private.ar_first_watch where lead=900000001 and outcome is null;
  update private.ar_alert set status=200 where request_id=w.assignment;
  perform private.ar_first_tick();
  if exists(select from private.ar_first_log where assignment=w.assignment) then raise exception 'early';end if;
  for k in 1..2 loop
   update private.ar_first_watch set next_check=now(),read_id=-19001-k,requested=now() where assignment=w.assignment;
   perform private.ar_first_tick();
   perform private.ar_first_tick();
   if (select count(*) from private.ar_first_log x join net.http_request_queue h on h.id=x.request_id
     join private.ar_pilot p on p.destination=convert_from(h.body,'UTF8')::jsonb->>'number'
     where x.assignment=w.assignment and h.url='https://katsuki-prod.uazapi.com/send/text')<>k then raise exception 'duplicate or wrong destination';end if;
  end loop;
 end if;
end $$;
select true passed;
rollback;
