begin;
-- Replace only the transport in this rollback-only transaction.
do $mock$
declare f text;
begin
 f:=pg_get_functiondef('private.kp_rehearse(jsonb,bigint,text)'::regprocedure);
 if position(' select net.http_post' in f)=0 then raise exception 'Unexpected transport';end if;
 execute split_part(f,' select net.http_post',1)||' request_id:=0; update private.kp_test_operator set dialogue=op.dialogue'||split_part(f,'update private.kp_test_operator set dialogue=op.dialogue',2);
end $mock$;
do $test$
declare e jsonb;r jsonb;g bigint;old_prompt text;
begin
 select jsonb_build_object('sender',phone,'channel','1436339762890531','ts',floor(extract(epoch from now()))) into strict e from private.kp_test_operator where company=35;
 select prompt into strict old_prompt from public.prompt_especifico where id_empresa=35 and node='Atendimento';
 perform private.kp_rehearse(e||'{"id":"ana-test-1","body":"/reiniciar"}');
 r:=private.kp_rehearse(e||'{"id":"ana-test-2","body":"Sim"}');
 assert strpos(r#>>'{context,request,messages,0,content}',old_prompt)=1;
 g:=(r#>>'{context,generation}')::bigint;
 perform private.kp_rehearse(r#>'{context,event}',g,'{"action":"reply","text":"Como funciona hoje?"}');
 assert (select state='waiting' from private.kp_test_operator where company=35);
 update public.prompt_especifico set prompt='Versão temporária' where id_empresa=35 and node='Atendimento';
 r:=private.kp_rehearse(e||'{"id":"ana-test-3","body":"Manual"}');
 assert strpos(r#>>'{context,request,messages,0,content}','Versão temporária')=1;
 assert r#>>'{context,request,messages,3,content}'='Como funciona hoje?';
 perform private.kp_rehearse(r#>'{context,event}',(r#>>'{context,generation}')::bigint,'{"action":"handoff","text":""}');
 assert (select state='finished' from private.kp_test_operator where company=35);
 perform private.kp_rehearse(e||'{"id":"ana-test-4","body":"/sair"}');
 assert (select dialogue='[]' and state='off' from private.kp_test_operator where company=35);
 begin perform public.hub_kp_prompt();raise exception 'anonymous access';exception when insufficient_privilege then null;end;
end $test$;
select true passed;
rollback;
