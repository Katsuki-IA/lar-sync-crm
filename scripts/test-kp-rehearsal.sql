begin;
-- Isolated WhatsApp rehearsal. No campaign, CRM or sales queue writes.
create table if not exists private.kp_test_operator (
 company bigint primary key check(company=35),
 phone text not null check(phone ~ '^55419[0-9]{8}$'),
 display_name text not null,
 state text not null default 'off' check(state in ('off','waiting','thinking','finished')),
 generation bigint not null default 0,
 opening text, expires_at timestamptz, last_request bigint
);
create table if not exists private.kp_test_seen (
 message_id text primary key, received_at timestamptz not null default now()
);
revoke all on private.kp_test_operator,private.kp_test_seen from public,anon,authenticated;

create or replace function private.kp_rehearse(p_event jsonb,p_generation bigint default null,p_decision text default null)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
 op private.kp_test_operator;
 sender text:=p_event->>'sender';
 channel text:=p_event->>'channel';
 mid text:=p_event->>'id';
 body text:=btrim(coalesce(p_event->>'body',''));
 cmd text:=lower(body);
 answer text;
 request_id bigint;
 payload jsonb;
 pass constant jsonb:='{"route":"normal"}';
 stop constant jsonb:='{"route":"stop"}';
begin
 if channel is distinct from '1436339762890531' then return pass; end if;
 select * into op from private.kp_test_operator where company=35 for update;
 if not found or sender is null or sender not in (op.phone,left(op.phone,4)||substr(op.phone,6)) then return pass; end if;
 if not exists(select 1 from private.kp_companies where id_empresa=35 and phone_number_id=channel) then return stop; end if;
 if nullif(mid,'') is null then return stop; end if;
 if p_generation is not null then
   if op.generation<>p_generation or op.state<>'thinking' or op.expires_at<=now() then return stop; end if;
   answer:=case p_decision
     when 'declined' then 'Tudo bem, '||op.display_name||'! Agradeço pelo retorno e pela atenção. Tenha um ótimo dia!'
     when 'opt_out' then '[Teste] Pedido de parada reconhecido. No fluxo real, o contato seria interrompido sem resposta.'
     when 'response_received' then '[Teste] Aqui o atendimento seria transferido para a Ana. Nenhum aviso real foi enviado.'
     else '[Teste] Não foi possível classificar. Use /reiniciar.' end;
   op.state:='finished';
 else
   if exists(select 1 from private.kp_test_seen where message_id=mid) then return stop; end if;
   if cmd not in ('/iniciar','/reiniciar','/sair') and (op.state='off' or op.expires_at<=now()) then return pass; end if;
   if coalesce((p_event->>'ts')::bigint,0)<extract(epoch from clock_timestamp())-600 then return stop; end if;
   insert into private.kp_test_seen(message_id) values(mid) on conflict do nothing;
   if not found then return stop; end if;
   if cmd in ('/iniciar','/reiniciar') then
     select replace(replace(t.body,'[Nome]',op.display_name),'[Saudacao]',
       case when (clock_timestamp() at time zone 'America/Sao_Paulo')::time<time '12:00' then 'Bom dia' else 'Boa tarde' end)
       into answer from private.kp_templates t where t.id_empresa=35 and t.step=0;
     if nullif(answer,'') is null then raise exception 'Missing opening'; end if;
     op.opening:=answer; op.state:='waiting'; op.generation:=op.generation+1;
     op.expires_at:=now()+interval '24 hours';
   elsif cmd='/sair' then
     op.state:='off'; op.generation:=op.generation+1; op.opening:=null; op.expires_at:=null;
     answer:='Teste encerrado. Use /iniciar para começar de novo.';
   elsif op.state='finished' then
     answer:='Teste concluído. Use /reiniciar ou /sair.';
   elsif op.state='thinking' then return stop;
   elsif body='' then answer:='Neste teste, responda por texto.';
   else
     update private.kp_test_operator set state='thinking' where company=35;
     return jsonb_build_object('route','classify','context',jsonb_build_object(
       'phase','identity','last_outbound',op.opening,'reply',body,'generation',op.generation,
       'event',p_event-'body'));
   end if;
 end if;
 payload:=jsonb_build_object('messaging_product','whatsapp','to',sender,'type','text',
   'biz_opaque_callback_data','kp35-rehearsal','text',jsonb_build_object('body',answer));
 request_id:=1;
 update private.kp_test_operator set state=op.state,generation=op.generation,opening=op.opening,
   expires_at=op.expires_at,last_request=request_id where company=35;
 return stop;
end $fn$;
revoke all on function private.kp_rehearse(jsonb,bigint,text) from public,anon,authenticated;
delete from private.kp_test_operator where company=35;
insert into private.kp_test_operator(company,phone,display_name) values(35,'5541999990000','André');
do $test$
declare e jsonb:=jsonb_build_object('sender','5541999990000','channel','1436339762890531','ts',floor(extract(epoch from now())));r jsonb;
begin
 assert private.kp_rehearse(e||'{"id":"t0","body":"oi"}') ->>'route'='normal';
 assert private.kp_rehearse(e||'{"id":"t0","sender":"5541999990001","body":"/iniciar"}')->>'route'='normal';
 assert private.kp_rehearse(e||'{"id":"t0","channel":"other","body":"/iniciar"}')->>'route'='normal';
 perform private.kp_rehearse(e||'{"id":"t1","body":"/iniciar"}');
 perform private.kp_rehearse(e||'{"id":"t1","body":"/iniciar"}');
 assert (select generation=1 and state='waiting' and opening like '%André%' from private.kp_test_operator where company=35);
 r:=private.kp_rehearse(e||'{"id":"t2","body":"Sim, sou eu"}');
 assert r->>'route'='classify';
 perform private.kp_rehearse(e||'{"id":"t3","body":"/reiniciar"}');
 perform private.kp_rehearse(r#>'{context,event}',1,'response_received');
 assert (select state='waiting' from private.kp_test_operator where company=35);
 r:=private.kp_rehearse(e||'{"id":"t4","body":"Sem interesse"}');
 perform private.kp_rehearse(r#>'{context,event}',2,'declined');
 assert (select state='finished' from private.kp_test_operator where company=35);
 perform private.kp_rehearse(e||'{"id":"t5","body":"/sair"}');
 assert (select state='off' and opening is null from private.kp_test_operator where company=35);
 assert private.kp_rehearse(e||'{"id":"t6","body":"oi"}')->>'route'='normal';
end $test$;
select true passed;
rollback;
