begin;
do $test$
declare p private.ar_pilot; short_id text; req bigint;
begin
 select * into strict p from private.ar_pilot;
 select sender into strict short_id from private.ar_dialog;
 if short_id is distinct from overlay(p.destination placing '' from 5 for 1) or
 private.ar_inbox(p.lead_phone,'route-old','Etapas do teste',null,null) or
 private.ar_inbox(overlay(p.lead_phone placing '' from 5 for 1),'route-old2','Etapas do teste',null,null)
 then raise exception 'old tester accepted';end if;
 if not private.ar_inbox(short_id,'route-new','Etapas do teste',null,null) then raise exception 'new inbound';end if;
 if not exists(select from private.ar_queries where kind='stages' and answered is null) then raise exception 'new tester';end if;
 req:=private.ar_say('test');
 if not exists(select from net.http_request_queue where id=req and convert_from(body,'UTF8')::jsonb->>'number'=p.destination)
 then raise exception 'send route';end if;
end $test$;
select true passed;
rollback;
