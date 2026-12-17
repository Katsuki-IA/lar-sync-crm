-- After ar-stage-edit.sql. Set ar.tester locally in the same transaction.
do $switch$
declare
 tester text:=current_setting('ar.tester');
 old_hash text:='39cc167081477904995fa08adf70d4fa';
 r record; fn text; guards int:=0; checks int:=0;
begin
 if md5(tester) is distinct from 'bb2c71b0419cdca0c440ddc290fb13bc' then raise exception 'tester mismatch';end if;
 perform from private.ar_dialog where singleton and phase='done' for update;
 if not found or exists(select from private.ar_review where expires>now()) or exists(select from private.ar_voice)
 or exists(select from private.ar_queries where answered is null) then raise exception 'busy';end if;
 alter table private.ar_pilot add column lead_phone text;
 update private.ar_pilot set lead_phone=destination,destination=tester where singleton and enabled and md5(destination)=old_hash;
 if not found then raise exception 'unexpected pilot';end if;
 alter table private.ar_pilot alter column lead_phone set not null,
 add constraint ar_test_identity check(md5(lead_phone)='39cc167081477904995fa08adf70d4fa');
 update private.ar_dialog set sender=overlay(tester placing '' from 5 for 1),prompt_request=null where singleton;
 for r in select oid,proname,prosrc from pg_proc where pronamespace='private'::regnamespace and proname like 'ar\_%'
 and (strpos(prosrc,old_hash)>0 or proname in ('ar_agenda_dispatch','ar_stage_tick','ar_stage_edit_tick')) loop
  fn:=pg_get_functiondef(r.oid);
  if strpos(fn,old_hash)>0 then
   guards:=guards+1;
   fn:=replace(fn,old_hash,md5(tester));
  end if;
  if r.proname in ('ar_agenda_tick','ar_dialog_tick','ar_stage_tick','ar_stage_edit_tick') then
   if strpos(fn,'(select destination from ar_pilot)')=0 then raise exception 'missing identity check';end if;
   fn:=replace(fn,'(select destination from ar_pilot)','(select lead_phone from ar_pilot)');
   checks:=checks+1;
  elsif r.proname='ar_agenda_dispatch' then
   if strpos(fn,'p.destination')=0 then raise exception 'missing agenda check';end if;
   fn:=replace(fn,'p.destination','p.lead_phone');
   checks:=checks+1;
  end if;
  execute fn;
 end loop;
 if checks<>5 or guards<>10 or not private.ar_review_enabled() then raise exception 'unexpected routing % %',checks,guards;end if;
end $switch$;
