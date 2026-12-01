-- The two prospecting operations share the transport but have separate notice destinations.
do $migration$
declare
  definition text := pg_get_functiondef('private.kp_claim_notice()'::regprocedure);
  old_guard text := 'cfg.recipient_phone=''554188574242''';
  new_guard text := 'cfg.recipient_phone = case c.id_empresa when 35 then ''554188574242'' when 36 then ''554187985312'' end';
begin
  if strpos(definition,old_guard)=0 then raise exception 'Unexpected prospect notice guard'; end if;
  update private.kp_companies set recipient_phone='554187985312'
  where id_empresa=36 and operation=2 and recipient_phone='554188574242';
  if not found then raise exception 'Unexpected prospect notice configuration'; end if;
  execute replace(definition,old_guard,new_guard);
end $migration$;
