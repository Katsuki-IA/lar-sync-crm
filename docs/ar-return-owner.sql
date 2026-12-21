-- Pause the mirror and return the main pilot to its original test phone.
do $switch$
declare
 owner_phone text;
 old_hash constant text:='bb2c71b0419cdca0c440ddc290fb13bc';
 r record; guards int:=0;
begin
 select lead_phone into strict owner_phone from private.ar_pilot
 where singleton and enabled and md5(destination)=old_hash
 and md5(lead_phone)='39cc167081477904995fa08adf70d4fa' for update;
 perform from private.ar_dialog where singleton and phase='done' for update;
 if not found or exists(select from private.ar_review where expires>now()) or exists(select from private.ar_voice)
 or exists(select from private.ar_queries where answered is null) then raise exception 'busy';end if;
 update ar317.ar_pilot set enabled=false where singleton;
 update private.ar_pilot set destination=owner_phone where singleton;
 update private.ar_dialog set sender=overlay(owner_phone placing '' from 5 for 1),prompt_request=null where singleton;
 for r in select oid from pg_proc where pronamespace='private'::regnamespace
 and proname like 'ar\_%' and strpos(prosrc,old_hash)>0 loop
  execute replace(pg_get_functiondef(r.oid),old_hash,md5(owner_phone));
  guards:=guards+1;
 end loop;
 if guards<>10 or not private.ar_review_enabled() or ar317.ar_review_enabled()
 then raise exception 'unexpected routing %',guards;end if;
end $switch$;
