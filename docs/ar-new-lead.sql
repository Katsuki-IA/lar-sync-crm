-- Apply after ar-unified.sql. Only format the notification sent to the pilot.
create or replace function private.ar_new_lead_message(lead_id bigint, lead_data jsonb, broker_name text)
returns text language plpgsql stable set search_path=pg_catalog as $$
declare
 client text:=nullif(trim(regexp_replace(lead_data->>'nome','[[:space:][:cntrl:]]+',' ','g')),'');
 project text:=nullif(trim(regexp_replace(lead_data#>>'{empreendimento,0,nome}','[[:space:][:cntrl:]]+',' ','g')),'');
 broker text:=substring(broker_name from '[^[:space:]]+');
 phone text:=regexp_replace(lead_data->>'telefone','[[:space:]().-]','','g');
 draft text;
begin
 if project=upper(project) then project:=initcap(project);end if;
 draft:='Olá'||coalesce(', '||client,'')||', aqui é '||coalesce('o '||broker,'a equipe da Andrade Ribeiro')||
  ', estou entrando em contato porque recebi seu pedido de informações sobre '||
  coalesce('o '||project,'o empreendimento')||', correto?';
 return concat_ws(chr(10)||chr(10),
  '🔔Novo lead'||coalesce(' do '||project,'')||': '||lead_id,
  coalesce(client,'Nome não informado'),
  case when phone ~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$'
   then 'https://wa.me/55'||regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1')||
    '?text='||net._urlencode_string(draft::varchar)
   else 'Telefone indisponível ou inválido no CV.' end);
end $$;
revoke all on function private.ar_new_lead_message(bigint,jsonb,text) from public,anon,authenticated;

do $$
declare fn text; start_at int; end_at int;
begin
 select pg_get_functiondef('private.ar_process()'::regprocedure) into fn;
 start_at:=strpos(fn,'phone:=regexp_replace(l->>''telefone''');
 end_at:=strpos(fn,'select net.http_post(url:=t.base_url||''/send/text''');
 if start_at=0 or end_at<=start_at or strpos(fn,'🔔 Novo lead para ')=0 then raise exception 'unexpected alert format';end if;
 execute left(fn,start_at-1)||'msg:=private.ar_new_lead_message(e.lead,l,who);'||chr(10)||'      '||substr(fn,end_at);
end $$;
