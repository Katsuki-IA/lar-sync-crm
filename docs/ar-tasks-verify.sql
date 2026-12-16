-- Re-read the same task even if the write response is missing or malformed.
alter table private.ar_task_audit add column patch_code integer;
do $$
declare fn text; anchor text:='if reply->>''code'' is distinct from ''200'' or t is null then';
begin
 select pg_get_functiondef(oid) into strict fn from pg_proc where proname='ar_task_result'
  and pronamespace='private'::regnamespace and strpos(prosrc,anchor)>0;
 fn:=replace(fn,$old$  if a.task_state='patch' then
   update ar_review set task_claim=null,task_state='verify',changed=now() where singleton;return;
  end if;$old$,'');
 execute replace(fn,anchor,$patch$if a.task_state='patch' then
   update ar_task_audit set patch_code=case when reply->>'code' ~ '^[0-9]{1,3}$' then (reply->>'code')::integer else 0 end
    where ticket=a.ticket;
   update ar_review set task_claim=null,task_state='verify',changed=now() where singleton;return;
  end if;
  $patch$||anchor);
end $$;
