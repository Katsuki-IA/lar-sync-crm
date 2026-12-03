begin;

do $check$
declare a jsonb; b jsonb; c jsonb; d jsonb;
begin
 a:=public.hub_record_wa_status('0','test-hub-unique-0312','0','sent',now(),null,null,'test-hub-0312-sent','{}','a');
 b:=public.hub_record_wa_status('0','test-hub-unique-0312','0','sent',now(),null,null,'test-hub-0312-sent','{}','b');
 c:=public.hub_record_wa_status('0','test-hub-unique-0312','0','sent',now(),null,null,'test-hub-0312-sent','{}','a');
 d:=public.hub_record_wa_status('0','test-hub-unique-0312','0','read',now(),null,null,'test-hub-0312-read','{}','b');
 if (a,b,c,d) is distinct from ('{"process_event":true}'::jsonb,'{"process_event":false}'::jsonb,'{"process_event":true}'::jsonb,'{"process_event":true}'::jsonb) then raise exception 'status regression'; end if;
end $check$;
select true as passed;
rollback;
