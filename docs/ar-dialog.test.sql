-- Run with a configured pilot, never commit test requests.
begin;
do $$
declare tok uuid; rid bigint;
begin
 if exists(select from pg_proc where pronamespace='private'::regnamespace
   and proname in ('ar_say','ar_answer','ar_preview','ar_dialog_tick')
   and prosrc ~* 'update ar_dialog set [^;]*;' and
   regexp_replace(prosrc,'update ar_dialog set [^;]+ where singleton = true;','','gi') ~* 'update ar_dialog set ')
 then raise exception 'unscoped pilot update';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'start-test','iniciar 41074');
 if not exists(select from private.ar_dialog where phase='ask') then raise exception 'start';end if;
 update private.ar_dialog set phase='ask',expires=now()+interval '2 hours' where singleton = true;
 if private.ar_answer('5511000000000','bad','Teste') then raise exception 'sender';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'a','Gostou, pediu retorno amanhã às 15h.');
 select token into strict tok from private.ar_dialog_tick();
 perform private.ar_preview(tok,'retorno');
 if not exists(select from private.ar_dialog where phase='confirm' and due=(now() at time zone 'America/Sao_Paulo')::date+1+time '15:00') then raise exception 'date';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'a','sim');
 if not exists(select from private.ar_dialog where phase='confirm') then raise exception 'dup';end if;
 perform private.ar_answer((select destination from private.ar_pilot),'b','sim');
 perform private.ar_dialog_tick();
 if not exists(select from private.ar_dialog where phase='read' and request_id is not null) then raise exception 'read';end if;
 select request_id into strict rid from private.ar_dialog;
 perform private.ar_answer((select destination from private.ar_pilot),'b','sim');
 if not exists(select from private.ar_dialog where phase='read' and request_id=rid) then raise exception 'duplicate confirmation';end if;
insert into net._http_response(id,status_code,content) values(-4107401,200,jsonb_build_object('total',1,'leads',jsonb_build_array(jsonb_build_object(
 'nome','TESTE SECRETÁRIA KATSUKI','idlead',41074,'gestor','{"id":117}'::jsonb,'situacao','{"id":1}'::jsonb,
 'telefone','+'||(select destination from private.ar_pilot),'email',(select cv_crm_email from public.credentials where id_empresa=19))))::text);
 update private.ar_dialog set request_id=-4107401 where singleton = true;
 perform private.ar_dialog_tick();
 if not exists(select from private.ar_dialog d join net.http_request_queue h on h.id=d.request_id
 where phase='write' and convert_from(h.body,'UTF8')::jsonb#>>'{interacoes,0,tarefa,idresponsavel}'='117'
 and convert_from(h.body,'UTF8')::jsonb->>'nome'='TESTE SECRETÁRIA KATSUKI') then raise exception 'payload';end if;
end $$;
rollback;
