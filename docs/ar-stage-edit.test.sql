begin;
-- No external sends. Fixtures and queue entries are rolled back.
do $$
declare a private.ar_review; t uuid; dest text; c int; i int;
begin
 select destination into strict dest from private.ar_pilot;
 delete from private.ar_review where singleton;
 insert into net._http_response(id,status_code,content) select -1951,200,jsonb_build_object('total',1,'leads',jsonb_build_array(jsonb_build_object(
 'idlead',41074,'nome','TESTE SECRETÁRIA KATSUKI','email',cv_crm_email,'telefone','+'||(select lead_phone from private.ar_pilot),'gestor','{"id":117}'::jsonb,'situacao','{"id":9,"nome":"Visita Agendada"}'::jsonb)))::text
 from public.credentials where id_empresa=19;
 insert into net._http_response(id,status_code,content) values(-1952,200,'[{"idsituacao":9,"nome":"Visita Agendada","disponivel":false},{"idsituacao":8,"nome":"Visita Realizada","disponivel":true}]');
 foreach c in array array[403,200] loop
  perform private.ar_turn('Visita realizada no teste',null,false,now());
  for i in 1..2 loop
   perform private.ar_stage_edit_tick();
   update private.ar_review set task_snapshot='{"lead":-1951}' where origin='stage';
   perform private.ar_stage_edit_tick();
   if not exists(select from private.ar_review where task_snapshot ? 'flow') then raise exception 'lead check %',i;end if;
   update private.ar_review set task_snapshot='{"lead":-1951,"flow":-1952}' where origin='stage';
   select claim into t from private.ar_stage_edit_tick();
   if i=1 then
    if t is not null then raise exception 'early patch';end if;
    select * into strict a from private.ar_review where phase='confirm' and origin='stage';
    insert into net._http_response(id,status_code,content) values(a.prompt_request,200,jsonb_build_object('fromMe',true,'isGroup',false,'chatid',dest||'@s.whatsapp.net','messageid','stagepreview')::text);
    if private.ar_thumb(dest,'invalidtest','oldpreview') then raise exception 'stale reaction';end if;
    perform private.ar_turn('sim',null,true,now());
    if not exists(select from private.ar_review where phase='confirm') then raise exception 'voice confirmation';end if;
    if c=200 then perform private.ar_thumb(dest,'validtest','stagepreview');
    else perform private.ar_turn('SIM',null,false,now());end if;
   end if;
  end loop;
  if t is null or exists(select from private.ar_stage_edit_tick()) then raise exception 'claim';end if;
  perform private.ar_stage_status(t,c);
  if c=200 then update net._http_response set content=jsonb_set(content::jsonb,'{leads,0,situacao}','{"id":8,"nome":"Visita Realizada"}')::text where id=-1951;end if;
  update private.ar_review set task_snapshot='{"lead":-1951}' where origin='stage';
  perform private.ar_stage_edit_tick();
  if not exists(select from private.ar_stage_attempt where ticket=t and code=c and (verified is not null)=(c=200)) then raise exception 'verification';end if;
  if c=403 and not exists(select from net.http_request_queue where convert_from(body,'UTF8') like '%negou permissão%') then raise exception 'permission';end if;
 end loop;
end $$;
select true passed;
rollback;
