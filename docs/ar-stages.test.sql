begin;
do $$
declare flow jsonb:='[{"idsituacao":9,"nome":"Visita Agendada","disponivel":false},{"idsituacao":8,"nome":"Visita Realizada","disponivel":true},{"idsituacao":5,"nome":"Reserva","disponivel":false},{"idsituacao":3,"nome":"Descartado","disponivel":true,"flags":{"cancelada":"S"}}]';
 msg text; a private.ar_queries; invalid jsonb; baseline bigint;
begin
 msg:=private.ar_stage_text(9,flow);
 if msg not like '%Visita Agendada%Visita Realizada%Descartado (exige motivo)%' or msg like '%Reserva%' then raise exception 'wrong stages';end if;
 foreach invalid in array array[flow||flow,flow-'0'::int,flow||'[{}]'::jsonb] loop
  begin
   perform private.ar_stage_text(9,invalid);
   raise exception 'invalid response accepted';
  exception when raise_exception then
   if sqlerrm='invalid response accepted' then raise;end if;
  end;
 end loop;
 if exists(select from private.ar_queries where answered is null) then raise exception 'busy';end if;
 select coalesce(max(id),0) into baseline from net.http_request_queue;
 perform private.ar_turn('Etapas do teste',null,false,now());
 if (select count(*) from net.http_request_queue where id>baseline and url like '%/send/text'
     and convert_from(body,'UTF8')::jsonb->>'text' like '%Estou consultando as etapas%')<>1 then raise exception 'missing immediate acknowledgement';end if;
 select * into strict a from private.ar_queries where answered is null and kind='stages';
 if private.ar_query_tick()<>'lead' then raise exception 'lead';end if;
 insert into net._http_response(id,status_code,content) select -1941,200,jsonb_build_object('total',1,'leads',jsonb_build_array(jsonb_build_object(
 'idlead',41074,'nome','TESTE SECRETÁRIA KATSUKI','email',cv_crm_email,'telefone','+'||destination,'gestor','{"id":117}'::jsonb,'situacao','{"id":9}'::jsonb)))::text
 from private.ar_pilot,public.credentials where id_empresa=19;
 update private.ar_queries set requests=array[-1941] where id=a.id;
 if private.ar_query_tick()<>'workflow' then raise exception 'scope';end if;
 insert into net._http_response(id,status_code,content) values(-1942,200,flow::text);
 update private.ar_queries set requests=array[-1941,-1942] where id=a.id;
 if private.ar_query_tick()<>'sent' then raise exception 'dispatch';end if;
 if not exists(select from private.ar_queries where id=a.id and requests is null and error is null and answered is not null) then raise exception 'cache';end if;
 if (select count(*) from net.http_request_queue where id>baseline and url like '%/send/text')<>2 then raise exception 'unexpected send count';end if;
 perform private.ar_turn('Quais são as próximas etapas do lead 41074?',null,true,now());
 if (select count(*) from net.http_request_queue where id>baseline and url like '%/send/text'
     and convert_from(body,'UTF8')::jsonb->>'text' like '%Estou consultando as etapas%')<>2 then raise exception 'audio acknowledgement';end if;
 if not exists(select from private.ar_queries where answered is null and kind='stages') then raise exception 'audio';end if;
end $$;
select true passed;
rollback;
