-- Idle pilot only. Roll back fixtures and queued sends.
begin;
do $$
declare a record; original jsonb; updated jsonb; op text; dt text; v int;
begin
 if exists(select from private.ar_review) or not exists(select from private.ar_dialog where phase='done') then raise exception 'busy';end if;
 update private.ar_task_control set sample=null,enabled_until=now()+interval '1 hour',allow_patch=true;
 dt:=to_char((now() at time zone 'America/Sao_Paulo')::date+1+time '14:00','YYYY-MM-DD HH24:MI:SS');
 original:=jsonb_build_object('code',200,'data',jsonb_build_object('idtarefa',99001,'idlead',41074,
 'nome','[Teste AR 00000000-0000-0000-0000-000000000001] Retorno','situacao','P','data','2026-12-16 16:41:00'));
 perform private.ar_turn('cancelar visita 48392',null,false,now());
 if exists(select from private.ar_review where origin='task') then raise exception 'visit';end if;
 perform private.ar_turn('tarefas do teste',null,false,now());
 select * into strict a from private.ar_task_tick();
 perform private.ar_task_result(a.claim,jsonb_build_object('code',200,'pagination','{"totalRegistros":1}'::jsonb,'data',jsonb_build_array(original->'data')));
 if exists(select from private.ar_review) then raise exception 'list';end if;
 foreach op in array array['C','CA','move'] loop
  perform private.ar_turn(case op when 'C' then 'concluir tarefa #99001' when 'CA' then 'cancelar a tarefa 99001' else 'reagendar retorno 99001 para amanhã' end,null,true,now());
  if not exists(select from private.ar_review where task_state='detail' and task_action=op) then raise exception 'detail %',op;end if;
  perform private.ar_turn(case when op='move' then 'às duas da tarde' else 'teste de motivo' end,null,false,now());
  select * into strict a from private.ar_task_tick();
  if a.method<>'GET' or a.suffix<>'/99001' then raise exception 'unsafe';end if;
  perform private.ar_task_result(a.claim,original);
  if not exists(select from private.ar_review where phase='confirm' and task_state='ready') then raise exception 'preview %',op;end if;
  perform private.ar_turn('sim',null,true,now());
  if exists(select from private.ar_task_tick()) then raise exception 'voice';end if;
  perform private.ar_turn('sim',null,false,now());
  select * into strict a from private.ar_task_tick();
  if a.method<>'GET' then raise exception 'recheck';end if;
  perform private.ar_task_result(a.claim,original);
  select * into strict a from private.ar_task_tick();
  if a.method<>'PATCH' or (op='move' and (a.payload->>'data' is distinct from dt or a.suffix<>'/99001'))
   or (op<>'move' and (a.payload->>'situacao' is distinct from op or a.suffix<>'/99001/situacao'
   or a.payload->>case when op='CA' then 'motivoCancelamento' else 'motivoConcluido' end is distinct from 'teste de motivo'))
   then raise exception 'payload %',op;end if;
  if exists(select from private.ar_task_tick()) then raise exception 'repeat';end if;
  perform private.ar_task_result(a.claim,case when op='C' then '{"code":0}'::jsonb else '{"code":200,"data":{"idtarefa":99001}}'::jsonb end);
  select * into strict a from private.ar_task_tick();
  updated:=case when op='move' then jsonb_set(original,'{data,data}',to_jsonb(dt)) else jsonb_set(original,'{data,situacao}',to_jsonb(op)) end;
  perform private.ar_task_result(a.claim,updated);
  if not exists(select from private.ar_task_audit where task=99001 and action=op and verified is not null) then raise exception 'verify %',op;end if;
 end loop;
 perform private.ar_turn('cancelar tarefa #99001 porque duplicada',null,false,now());
 select * into strict a from private.ar_task_tick();
 perform private.ar_task_result(a.claim,original);
 perform private.ar_turn('sim',null,false,now());
 select * into strict a from private.ar_task_tick();
 perform private.ar_task_result(a.claim,jsonb_set(original,'{data,descricao}','"outra"'::jsonb));
 if exists(select from private.ar_task_tick()) or exists(select from private.ar_review) then raise exception 'changed';end if;
 update private.ar_task_control set enabled_until=null,allow_patch=false,sample=jsonb_build_array(original->'data'),sampled_at=now();
 perform private.ar_turn('tarefas do teste',null,false,now());
 perform private.ar_turn('reagendar tarefa 99001 para amanhã às 15h',null,true,now());
 if exists(select from private.ar_review) or exists(select from private.ar_task_tick()) then raise exception 'demo';end if;
end $$;
select true passed;
rollback;
