-- Idle pilot only, fixtures and pg_net calls roll back. Supersedes ar-agenda-pilot.test.sql after ar-unified.sql.
begin;
do $$
declare dest text; a record; l jsonb; tok uuid; t timestamp:='2030-05-01 08:30'; count_before int;
begin
 if exists(select from private.ar_review) or exists(select from private.ar_voice) or not exists(select from private.ar_dialog where phase='done') then raise exception 'pilot busy';end if;
 select destination into strict dest from private.ar_pilot;
 select jsonb_build_object('idlead',41074,'nome','TESTE SECRETÁRIA KATSUKI','telefone','+'||destination,
 'email',cv_crm_email,'gestor','{"id":117}'::jsonb,'situacao','{"id":1}'::jsonb,'tarefa',
 '[{"id":1,"nome":"[Teste AR 00000000-0000-0000-0000-000000000001] Retorno","data":"2030-05-01 15:00:00"},
 {"id":2,"nome":"Visita. Lead #41074, TESTE","data":"2030-05-01 17:00:00"},
 {"id":3,"nome":"Visita. Lead #41074, TESTE","data":"2030-05-01 18:00:00","data_cancelamento":{"data_cad":"2030-04-30"}},
 {"id":4,"nome":"Visita. Lead #41074, TESTE","data":"2030-05-01 19:00:00","data_conclusao":"2030-04-30"},
 {"id":5,"nome":"Visita. Lead #41074, TESTE","data":"2030-05-01 20:00:00","situacao":"CA"}]'::jsonb)
 into strict l from private.ar_pilot,public.credentials where id_empresa=19;
 update private.ar_agenda_control set enabled=true where singleton;
 update private.ar_dialog set phase='done' where singleton;
 if (select count(*) from private.ar_agenda_plan(l,t))<>5 or
 exists(select from private.ar_agenda_items(l||'{"corretor":{"id":1}}')) or
 exists(select from private.ar_agenda_items(l||'{"idlead":100}')) then raise exception 'scope';end if;
 if private.ar_agenda_dispatch(l,t)<>1 then raise exception 'morning';end if;
 if private.ar_agenda_dispatch(l,t)<>0 then raise exception 'duplicate';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 14:30')<>1 then raise exception 'before';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 15:15')<>1 then raise exception 'after';end if;
 perform private.ar_inbox(dest,'unified1',null,'unified1',null);
 if not exists(select from private.ar_voice) then raise exception 'voice';end if;
 insert into net._http_response(id,status_code,content) values(-190981,200,jsonb_build_object('base64Data','SUQz'||repeat('A',120))::text);
 update private.ar_voice set req=-190981;
 select * into strict a from private.ar_review_tick();
 if a.mp3 is null then raise exception 'voice start';end if;
 perform private.ar_review_transcript(a.tok,'Pediu para ligar amanhã');
 select * into strict a from private.ar_review_tick();
 perform private.ar_review_preview(a.tok,'contato','retorno');
 if not exists(select from private.ar_review where phase='ask' and booking_day is not null and task_ref like 'Feedback #1 %') then raise exception 'missing time';end if;
 perform private.ar_inbox(dest,'unified2','às três da tarde',null,null);
 perform private.ar_review_tick();
 if not exists(select from private.ar_review where phase='confirm' and due::time=time '15:00') then raise exception 'confirm';end if;
 perform private.ar_turn('sim',null,true,now());
 perform private.ar_inbox(dest,'old','sim',null,'stale-id');
 if not exists(select from private.ar_review where phase='confirm') then raise exception 'unconfirmed';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 16:00')<>1 then raise exception 'visit';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 18:00')<>0 then raise exception 'overlap';end if;
 perform private.ar_inbox(dest,'unified3','SIM',null,null);
 if not exists(select from private.ar_dialog where phase='read' and feedback like 'Feedback #1 %Pediu para ligar amanhã' and due::time=time '15:00') then raise exception 'reference';end if;
 update private.ar_dialog set phase='done' where singleton;
 if private.ar_agenda_dispatch(l,'2030-05-01 18:01')<>1 then raise exception 'deferred feedback';end if;
 perform private.ar_inbox(dest,'unified4','Visitou o apartamento',null,null);
 select * into strict a from private.ar_review_tick();
 perform private.ar_review_preview(a.tok,'visita','nenhum');
 perform private.ar_inbox(dest,'unified5','SIM',null,null);
 if not exists(select from private.ar_dialog where phase='read' and feedback like 'Feedback #2 %Visitou o apartamento' and due is null) then raise exception 'visit note';end if;
end $$;
select true passed;update private.ar_dialog set phase='done';do $$
declare dest text; a record; tok uuid; fake jsonb;
begin
 if exists(select from private.ar_review) or exists(select from private.ar_voice) or not exists(select from private.ar_dialog where phase='done') then raise exception 'pilot busy';end if;
 select destination into strict dest from private.ar_pilot;
 fake:=jsonb_build_object('chatid',dest||'@s.whatsapp.net','fromMe',true,'isGroup',false);
 insert into private.ar_owner values(9000911,318);
 insert into private.ar_alert(request_id,lead,broker,status) values(-911,9000911,318,200);
 insert into private.ar_stale_run(day,requests,highlights,sent_id,sent_at,http)
 values(current_date+1,'{}',array[9000912,9000913],-912,now(),200);
 insert into net._http_response(id,status_code,content) values
 (-911,200,(fake||'{"messageid":"alert"}')::text),(-912,200,(fake||'{"messageid":"list"}')::text);
 perform private.ar_inbox('5511999900000','ext','Liguei',null,'alert');
 perform private.ar_inbox(dest,'bad','Liguei',null,'invalid');
 if exists(select from private.ar_review) then raise exception 'unknown';end if;
 perform private.ar_inbox(dest,'ok','Liguei sem sucesso',null,'alert');
 perform private.ar_inbox(dest,'ok','Duplicado',null,'alert');
 select * into strict a from private.ar_review_tick();
 if a.relato<>'Liguei sem sucesso' or not exists(select from private.ar_review where lead=9000911 and not test_booking) then raise exception 'alert';end if;
 perform private.ar_review_preview(a.tok,'sem_resposta','nenhum');
 perform private.ar_inbox(dest,'q','Quais são meus leads parados?',null,null);
 if not exists(select from private.ar_review where phase='confirm') or not exists(select from private.ar_queries where asked=now() and kind='stale') then raise exception 'query';end if;
 perform private.ar_inbox(dest,'confirm','sim',null,null);
 perform private.ar_turn('Está avaliando a proposta','list',true,now());
 if not exists(select from private.ar_review where lead=0 and held is not null) then raise exception 'choice';end if;
 perform private.ar_inbox(dest,'pick','o segundo',null,null);
 if not exists(select from private.ar_review where lead=9000913 and relato='Está avaliando a proposta') then raise exception 'resume';end if;
 perform private.ar_inbox(dest,'cancel','cancelar',null,null);
 if not exists(select from private.ar_dialog where phase='done') then raise exception 'simulation';end if;
 perform private.ar_inbox(dest,'v',null,'v',null);
 update private.ar_voice set transcribing=true returning ar_voice.tok into tok;
 perform private.ar_review_transcript(tok,'Quais são minhas visitas da semana?');
 if not exists(select from private.ar_queries where asked=now() and kind='visits') then raise exception 'spoken query';end if;
 perform private.ar_inbox(dest,'v2',null,'v2',null);
 update private.ar_voice set transcribing=true returning ar_voice.tok into tok;
 perform private.ar_inbox(dest,'start','iniciar 41074',null,null);
 perform private.ar_review_transcript(tok,'Liguei sem sucesso');
 if not exists(select from private.ar_review where origin='test' and phase='ask' and relato is null) then raise exception 'late';end if;
end $$;
select true passed;
rollback;
