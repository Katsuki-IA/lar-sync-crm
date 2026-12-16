-- Requires configured pilot. Roll back all simulated messages.
begin;
do $$
declare l jsonb; tok uuid; t timestamp:='2030-05-01 08:30'; count_before int;
begin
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
 perform private.ar_answer((select destination from private.ar_pilot),'test-agenda-a','Anotar: pediu uma proposta.');
 select token into tok from private.ar_dialog_tick();
 if not exists(select from private.ar_dialog where phase='confirm' and agenda_context like 'Feedback #1 %') then raise exception 'context';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 16:00')<>1 then raise exception 'visit';end if;
 if private.ar_agenda_dispatch(l,'2030-05-01 18:00')<>0 then raise exception 'overlap';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'test-agenda-b','SIM');
 if not exists(select from private.ar_dialog where phase='read' and feedback like 'Feedback #1 %pediu uma proposta.') then raise exception 'reference';end if;
 update private.ar_dialog set phase='done' where singleton;
 if private.ar_agenda_dispatch(l,'2030-05-01 18:01')<>1 then raise exception 'deferred feedback';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'test-agenda-c','cancelar');
 if not exists(select from private.ar_dialog where phase='done' and agenda_context is null) then raise exception 'cancel';end if;
end $$;
select true passed;
rollback;
