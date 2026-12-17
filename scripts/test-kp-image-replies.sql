begin;
-- Run in a rollback-only transaction after migration. Replace both transports before exercising them.
do $test$
declare f text; msg text:=$msg$Show, Ana! Aqui é a Laura, da Katsuki IA.
Somos especialistas em marketing e IA para incorporadoras, e um dos nossos cases foi aumentar em 32 vezes o agendamento de visitas com inteligência artificial.
Hoje o foco de vocês é girar o estoque ou estão com lançamento no momento?$msg$; e jsonb; g bigint; parts text[]; result jsonb;
begin
 parts:=string_to_array(msg,E'\n');
 assert private.kp_bubbles(msg)=parts;
 assert private.kp_bubbles(replace(msg,E'\n',' '))=parts;
 assert private.kp_bubbles('Oi! Tudo bem?')=array['Oi! Tudo bem?'];
 assert private.kp_bubbles('Olá!')=array['Olá!'];
 create temporary table sent(id bigint generated always as identity, body text);
 create temporary table receipts (like net._http_response including defaults);
 f:=pg_get_functiondef('private.kp_rehearse(jsonb,bigint,text)'::regprocedure);
 assert strpos(f,'select net.http_post')>0;
 execute split_part(f,'select net.http_post',1)||'insert into pg_temp.sent(body) values(coalesce(payload#>>''{image,link}'',payload#>>''{text,body}'')) returning id into request_id; update private.kp_test_operator set dialogue=op.dialogue'||split_part(f,'update private.kp_test_operator set dialogue=op.dialogue',2);
 f:=pg_get_functiondef('private.kp_next_test_bubble()'::regprocedure);
 assert strpos(f,'select net.http_post')>0;
 execute replace(split_part(f,'select net.http_post',1),'from net._http_response','from pg_temp.receipts')||'insert into pg_temp.sent(body) values(op.pending_bubbles[1]) returning id into rid; update private.kp_test_operator set last_request=rid'||split_part(f,'update private.kp_test_operator set last_request=rid',2);
 select jsonb_build_object('sender',phone,'channel','1436339762890531','id','mock-test') into e from private.kp_test_operator where company=35;
 update private.kp_test_operator set state='thinking',expires_at=now()+interval '2 hours' where company=35 returning generation into g;
 parts:=array['https://drive.google.com/uc?export=download&id=1tMFIyi7cK-qgsLQNsFiUQRJYpfcVqezZ']||parts;
 msg:='[IMG: 1tMFIyi7cK-qgsLQNsFiUQRJYpfcVqezZ]'||chr(10)||msg;
 perform private.kp_rehearse(e,g,jsonb_build_object('action','reply','text',msg)::text);
 perform private.kp_next_test_bubble();
 assert (select count(*)=1 from pg_temp.sent);
 insert into pg_temp.receipts(id,status_code,content) select i,200,'{"messages":[{"id":"wamid.mock"}]}' from generate_series(1,3) i;
 perform private.kp_next_test_bubble();
 perform private.kp_next_test_bubble();
 perform private.kp_next_test_bubble();
 assert (select array_agg(body order by id)=parts from pg_temp.sent);
 update private.kp_test_operator set state='thinking' where company=35;
 perform private.kp_rehearse(e,g,jsonb_build_object('action','reply','text',msg)::text);
 insert into pg_temp.receipts(id,status_code,content) values(5,400,'{}');
 perform private.kp_next_test_bubble();
 assert (select count(*)=5 from pg_temp.sent);
 assert not exists(select 1 from cron.job where jobname='kp-rehearsal-bubbles');
end $test$;
do $jobs$
declare f text; t text; x jsonb; i int; msg text:=$msg$Show, Ana! Aqui é a Laura, da Katsuki IA.
Somos especialistas em marketing e IA para incorporadoras, e um dos nossos cases foi aumentar em 32 vezes o agendamento de visitas com inteligência artificial.
Hoje o foco de vocês é girar o estoque ou estão com lançamento no momento?$msg$;
begin
 create temporary table kp_companies as select * from private.kp_companies where id_empresa in (35,36);
 update pg_temp.kp_companies set enabled=true;
 create temporary table kp_jobs (like private.kp_jobs including defaults including indexes);
 create temporary table kp_contacts as select distinct on (id_empresa) * from private.kp_contacts where id_empresa in(35,36);
 update pg_temp.kp_contacts set status='declined',legacy_lead_id=null,last_reply_at=now();
 create temporary table wa_messages as select * from public.wa_messages limit 0;
 insert into pg_temp.kp_jobs(contact_id,step,due_at,generation,body) select id,5,now()-interval '1 second',generation,case when id_empresa=35 then '[IMG: 1tMFIyi7cK-qgsLQNsFiUQRJYpfcVqezZ]' else '[IMG: 1FgEovUgsHi2Ey34m0oI8hfjCHl024aVk]' end||chr(10)||msg from pg_temp.kp_contacts;
 for f in select pg_get_functiondef(oid) from pg_proc where pronamespace='private'::regnamespace and proname in ('kp_claim','kp_complete') loop
   foreach t in array array['kp_companies','kp_jobs','kp_contacts'] loop
     f:=replace(f,'private.'||t,'pg_temp.'||t);
   end loop;
   execute replace(replace(f,'public.wa_messages','pg_temp.wa_messages'),'not private.kp_business_time(p_now)','false');
 end loop;
 for i in 0..3 loop
   for x in select * from private.kp_claim('reply') loop
     if i=0 then assert x#>>'{payload,type}'='image' and x#>>'{payload,image,link}'='https://drive.google.com/uc?export=download&id='||case when x->>'id_empresa'='35' then '1tMFIyi7cK-qgsLQNsFiUQRJYpfcVqezZ' else '1FgEovUgsHi2Ey34m0oI8hfjCHl024aVk' end; else assert x#>>'{payload,text,body}'=split_part(msg,E'\n',i); end if;
     perform private.kp_complete((x->>'job_id')::uuid,(x->>'token')::uuid,'wamid.'||(x->>'job_id'));
     perform private.kp_complete((x->>'job_id')::uuid,(x->>'token')::uuid,'wamid.'||(x->>'job_id'));
   end loop;
 end loop;
 assert (select count(*)=8 from pg_temp.kp_jobs where status='accepted');
 assert (select count(*)=8 from pg_temp.wa_messages);
end $jobs$;
select true ok;rollback;
