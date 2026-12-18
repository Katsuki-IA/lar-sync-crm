-- Apply once after ar317-pilot.sql. Change outbound templates only, never CRM identity checks.
create or replace function private.ar_display_name(val text, project boolean default false)
returns text language plpgsql immutable set search_path=pg_catalog as $$
declare s text:=nullif(trim(regexp_replace(val,'[[:space:][:cntrl:]]+',' ','g')),'');
begin
 if project and upper(s)='NEW PLACE PINHEIRINHO 2' then return 'New Place Pinheirinho';end if;
 if upper(s)=s or lower(s)=s then
  s:=initcap(s);
  s:=replace(replace(replace(replace(replace(replace(s,' Da ',' da '),' Do ',' do '),' De ',' de '),' Dos ',' dos '),' Das ',' das '),' E ',' e ');
 end if;
 return s;
end $$;

create or replace function private.ar_first_message(who text,client text,project text,lead bigint,step int)
returns text language sql immutable set search_path=pg_catalog as $$
 select concat_ws(chr(10)||chr(10),
  'Oi'||coalesce(', '||private.ar_display_name(who),'')||'! '||
  case when step=1 then 'Conseguiu falar com ' else 'Deu certo o contato com ' end||
  coalesce(left(private.ar_display_name(client),60),'o cliente')||'?',
  'Ele é o lead do '||left(private.ar_display_name(project,true),70)||'.',
  'Lead: '||lead)
$$;
revoke all on function private.ar_first_message(text,text,text,bigint,int),private.ar_display_name(text,boolean) from public,anon,authenticated;

do $templates$
declare r record; fn text; i int; j int; person text; pair text[]; count_first int:=0;
begin
 for r in select p.oid,proname n,ns.nspname ns from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
  where ns.nspname in ('private','ar317') and p.proname in (
  'ar_first_tick','ar_daily_summary','ar_query_text','ar_stale_summary','ar_new_lead_message',
  'ar_say','ar_review_send','ar_stage_input','ar_stage_edit_tick','ar_stage_text','ar_turn',
  'ar_task_input','ar_task_result','ar_booking_prepare','ar_review_preview','ar_review_input',
  'ar_agenda_plan','ar_agenda_dispatch','ar_preview','ar_answer','ar_dialog_tick') loop
  fn:=pg_get_functiondef(r.oid);
  person:=case when r.ns='private' then 'Priscila' else 'Gabriela' end;
  if r.n='ar_first_tick' then
   i:=strpos(fn,'msg:=concat_ws(chr(10),''🧪 *TESTE');
   j:=strpos(fn,'select net.http_post(url:=t.base_url||''/send/text''');
   if i=0 or j<=i then raise exception 'first contact anchor %',r.ns;end if;
   fn:=left(fn,i-1)||$first$msg:=private.ar_first_message(who,l->>'nome',l#>>'{empreendimento,0,nome}',w.lead,w.step);
     $first$||substr(fn,j);
   count_first:=count_first+1;
  elsif r.n='ar_new_lead_message' then
   fn:=replace(fn,'if project=upper(project) then project:=initcap(project);end if;',
    'project:=private.ar_display_name(project,true);client:=private.ar_display_name(client);broker:=private.ar_display_name(broker);');
   fn:=replace(fn,'🔔Novo lead','Novo lead');
  elsif r.n='ar_review_send' then
   fn:=replace(fn,quote_literal('🧪 *'||person||' · simulação*')||'||chr(10)||msg','msg');
  elsif r.n='ar_say' then
   fn:=replace(fn,'🧪 *Secretária AR · teste #','*Lead de teste ');
  elsif r.n='ar_task_result' then
   fn:=replace(fn,$a$then '🔴 ' else '📅 ' end$a$,$a$then 'Atrasado: ' else '' end$a$);
   fn:=replace(fn,'🔴 Horário passado. Para alterar, diga concluir, cancelar ou reagendar tarefa e informe o número.',
   'Para concluir, cancelar ou reagendar uma tarefa, me diga o número dela.');
  elsif r.n='ar_stale_summary' then
   fn:=replace(fn,$a$case when days>30 then '🔴 ' else '🟡 ' end||$a$,'');
   fn:=replace(fn,'🧪 *TESTE | Andrade Ribeiro · '||person||'*','Oi, '||person||'!');
   fn:=replace(fn,'Como estão estas negociações? Confira se houve contato desde o último registro, inclusive anotações.',
   'Conseguiu falar com algum destes clientes?');
   fn:=replace(fn,$a$'🎯 Revise cada caso e registre o próximo passo no CV.',$a$,'');
   fn:=replace(fn,'Use Responder e conte por texto ou áudio como foi o contato. Se houver vários leads, indique a posição ou o número. Simulação sem gravação no CV.',
   'Me conte como foi por texto ou áudio e indique o número do lead. Esta simulação não altera o CV.');
   fn:=replace(fn,'project||'' · ''','private.ar_display_name(project,true)||'' · ''');
  elsif r.n='ar_query_text' then
   fn:=replace(fn,'🧪 *'||person||' · Central de Vendas AR*','Oi, '||person||'!');
   fn:=replace(fn,'upper(term)','private.ar_display_name(term,true)');
   fn:=replace(fn,'coalesce(matched,project)','private.ar_display_name(coalesce(matched,project),true)');
   fn:=replace(fn,$a$||n||' lead(s)'$a$,$a$||n||case when n=1 then ' lead' else ' leads' end$a$);
  elsif r.n='ar_agenda_plan' then
   fn:=replace(fn,'TESTE SECRETÁRIA KATSUKI GABRIELA','o lead de teste 41136');
   fn:=replace(fn,'TESTE SECRETÁRIA KATSUKI','o lead de teste 41074');
   fn:=replace(fn,$a$'🔔 '||label$a$,$a$'Lembrete: '||lower(label)$a$);
   fn:=replace(fn,'Bom dia! Sua agenda de ','Bom dia! Aqui está sua agenda de ');
  elsif r.n='ar_agenda_dispatch' then
   fn:=replace(fn,'Responda por texto ou áudio. Se combinaram outro contato, diga quando. Só gravo no teste após SIM ou 👍 na prévia.',
    'Pode me contar por texto ou áudio. Se combinaram um retorno, me diga o dia e a hora. Só vou registrar depois que você confirmar.');
  end if;
  if r.n in ('ar_stale_summary','ar_query_text','ar_daily_summary') then
   fn:=replace(fn,'||client||','||private.ar_display_name(client)||');
  end if;
  if r.n in ('ar_preview','ar_answer') then
   fn:=replace(fn,'TESTE SECRETÁRIA KATSUKI GABRIELA','lead de teste 41136');
   fn:=replace(fn,'TESTE SECRETÁRIA KATSUKI','lead de teste 41074');
  end if;
  foreach pair slice 1 in array array[
   ['🧪 *Andrade Ribeiro · teste #','*Lead de teste '],['Etapa atual · ','Etapa atual: '],
   ['Próximas etapas indicadas pelo CV','Próximas etapas disponíveis'],
   ['SIMULAÇÃO · leitura de ','Simulação de '],['CORRIGIR','corrigir'],['CANCELAR','cancelar'],
   ['SIM','sim'],['INICIAR','iniciar'],['MENU','menu'],['MAIS','mais'],['FEEDBACK','feedback'],
   ['Situação · ','Situação: '],['Próximo passo · ','Próximo passo: '],
   ['Horário atual · ','Horário atual: '],['Novo horário · ','Novo horário: '],['Motivo · ','Motivo: '],
   ['Reaja com 👍 ou digite sim, corrigir ou cancelar.','Se estiver tudo certo, responda sim ou reaja com 👍. Você também pode corrigir ou cancelar.'],
   ['corrigir refaz o pedido. cancelar descarta a prévia.','Para mudar o pedido, digite corrigir. Para desistir, digite cancelar.'],
   ['✅ ',''],['📅 ',''],['📝 ',''],['🔎 ',''],['🎯 ',''],['💬 ',''],['📥 ',''],['🟡 ',''],['🔴 ',''],['⚪ ','']
  ] loop
   fn:=replace(fn,pair[1],pair[2]);
  end loop;
  if r.n in ('ar_booking_prepare','ar_query_text','ar_review_preview') then
   fn:=replace(fn,$a$''||note$a$,'note');
   fn:=replace(fn,$a$''||a.relato$a$,'a.relato');
   fn:=replace(fn,$a$then ''||to_char(appointment$a$,'then to_char(appointment');
  end if;
  if fn<>pg_get_functiondef(r.oid) then execute fn;end if;
 end loop;
 if count_first<>2 then raise exception 'missing pilot';end if;
end $templates$;
