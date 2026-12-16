-- Run after ar-stages.sql. Only acknowledge accepted commands, never worker retries.
do $patch$
declare
 fn text;
 anchor text:=$old$insert into ar_queries(kind) values('stages');return;$old$;
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc
 where proname='ar_turn' and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 if array_length(string_to_array(fn,anchor),1)<>2 then raise exception 'unexpected stage route';end if;
 execute replace(fn,anchor,$new$insert into ar_queries(kind) values('stages');
  begin
   perform ar_review_send('🔎 Estou consultando as etapas disponíveis no CV. Só um instante...');
  exception when others then
   -- Keep the query queued even if the acknowledgement cannot be scheduled.
   raise warning 'AR stage acknowledgement failed (%)',sqlstate;
  end;
  return;$new$);
end $patch$;
