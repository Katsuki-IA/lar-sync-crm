-- Run on a fresh isolated setup. All network calls remain inside this rolled-back transaction.
begin;
update ar317.ar_pilot set enabled=true;
do $$
declare p text; d text; prior text; v uuid; r bigint; item jsonb; f record;
begin
 select destination into p from ar317.ar_pilot;
 select sender into d from ar317.ar_dialog;
 select destination into prior from private.ar_pilot;
 if not ar317.ar_review_enabled() or private.ar_inbox(p,'test-ar317','menu',null,null) or ar317.ar_inbox(prior,'test-ar317','menu',null,null)
 then raise exception 'number isolation';end if;
 perform ar317.ar_inbox(d,'gar317-menu','menu',null,null);
 perform ar317.ar_query_tick();
 select outbound into strict r from ar317.ar_queries where kind='menu';
 if not exists(select from net.http_request_queue where id=r and convert_from(body,'UTF8')::jsonb->>'number'=p and convert_from(body,'UTF8')::jsonb->>'text' like '%Gabriela%') then raise exception 'wrong menu';end if;
 perform ar317.ar_inbox(p,'gar317-start','INICIAR 41136',null,null);
 if not exists(select from ar317.ar_review where lead=41136 and test_booking) then raise exception 'start';end if;
 perform ar317.ar_inbox(d,'gar317-note','Anotar: teste privado',null,null);
 select prompt_request into strict r from ar317.ar_review where phase='confirm';
 insert into net._http_response(id,status_code,content) values(r,200,jsonb_build_object('chatid',d||'@s.whatsapp.net','fromMe',true,'isGroup',false,'messageid','preview317')::text);
 if ar317.ar_thumb(prior,'wrong317','preview317') or not ar317.ar_thumb(d,'thumb317','preview317') then raise exception 'thumb';end if;
 if not exists(select from ar317.ar_dialog where phase='read') then raise exception 'confirmation';end if;
 perform ar317.ar_dialog_tick();
 select request_id into r from ar317.ar_dialog;
 if not exists(select from net.http_request_queue where id=r and url like '%41136%') then raise exception 'lead selector';end if;
 insert into net._http_response(id,status_code,content) values(-31700,200,jsonb_build_object('total',1,'leads',jsonb_build_array(jsonb_build_object('idlead',41136,'nome','TESTE SECRETÁRIA KATSUKI GABRIELA','gestor','{"id":117}'::jsonb,'telefone','+'||p,'email','pilotoar3172026@example.com','situacao','{"id":9,"nome":"Visita Agendada"}'::jsonb)))::text);
 update ar317.ar_dialog set request_id=-31700;
 perform private.ar_dialog_tick();
 if not exists(select from ar317.ar_dialog a join net.http_request_queue h on h.id=a.request_id
  where a.phase='write' and convert_from(h.body,'UTF8')::jsonb->>'idlead'='41136') then raise exception 'write scope';end if;
 update ar317.ar_dialog set phase='done',request_id=null;
 perform ar317.ar_inbox(p,'gar317voice',null,'gar317voice',null);
 update ar317.ar_voice set transcribing=true returning tok into v;
 perform private.ar_review_transcript(v,'minha carteira');
 if not exists(select from ar317.ar_queries where kind='all') then raise exception 'voice';end if;
 perform ar317.ar_inbox(d,'gar317stage','Visita realizada no teste',null,null);
 if not exists(select from ar317.ar_review where origin='stage' and lead=41136) then raise exception 'stage';end if;
 perform ar317.ar_stage_edit_tick();
 if not exists(select from ar317.ar_review where task_snapshot ? 'lead') then raise exception 'stage lookup';end if;
 insert into net._http_response(id,status_code,content) values(-31701,200,jsonb_build_object('total',1,'leads',jsonb_build_array(jsonb_build_object('idlead',41136,'nome','TESTE SECRETÁRIA KATSUKI GABRIELA','gestor','{"id":117}'::jsonb,'telefone','+'||p,'email','pilotoar3172026@example.com','situacao','{"id":9,"nome":"Visita Agendada"}'::jsonb)))::text);
 update ar317.ar_review set task_snapshot='{"lead":-31701}';
 perform ar317.ar_stage_edit_tick();
 if not exists(select from ar317.ar_review where task_snapshot ? 'flow') then raise exception 'stage scope';end if;
 delete from ar317.ar_review;
 perform ar317.ar_inbox(d,'gar317task','Tarefas do teste',null,null);
 if not exists(select from ar317.ar_task_tick() where method='GET') then raise exception 'task lookup';end if;
 if exists(select from private.ar_review where lead=41136) or not exists(select from private.ar_pilot where destination=prior) then raise exception 'crossed';end if;
 select * into strict f from ar317.ar_daily_summary('[{"idlead":1,"corretor":{"id":317},"situacao":{"id":4}},{"idlead":2,"corretor":{"id":318},"situacao":{"id":4}}]',localtimestamp);
 if f.active<>1 or f.msg not like '%Gabriela%' then raise exception 'broker';end if;
 insert into net._http_response(id,status_code,content) values(-317417,200,'{"total":1,"leads":[{"idlead":900317417,"nome":"Cliente Teste","situacao":{"id":2},"corretor":{"id":317},"telefone":"41999991234","empreendimento":[{"nome":"BLISS CUORE"}]}]}');
 insert into private.ar_event(lead,request_id) values(900317417,-317417);
 perform private.ar_process();
 if not exists(select from ar317.ar_alert a join net.http_request_queue q on q.id=a.request_id where a.lead=900317417 and convert_from(q.body,'UTF8')::jsonb->>'number'=p)
 or not exists(select from ar317.ar_first_watch where lead=900317417) then raise exception 'alert';end if;
end $$;
select true passed;
rollback;
