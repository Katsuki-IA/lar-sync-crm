-- After ar-messages.sql. Only the assignment alert, before the ar317 mirror.
-- Reuse the Hub verdict. Never forward quotes or notes to the broker.
create or replace function private.ar_context_line(kind text, snippet text)
returns text language plpgsql immutable strict set search_path=pg_catalog as $$
declare s text:=lower(trim(regexp_replace(snippet,'[[:space:]]+',' ','g')));
begin
 if s='' or kind not in ('information','broker','visit','simulation','purchase_plan') then return null; end if;
 if s ~ '\m(não|nao|nunca|desisti|cancelar|cancelei|engano|pare|fora|exceto|dispenso|sem interesse)\M' then return null; end if;
 return case
  when kind='visit' then 'Conversou sobre uma visita.'
  when kind='simulation' then 'Conversou sobre uma simulação.'
  when kind='purchase_plan' then 'Falou sobre os planos de compra.'
  when kind='broker' then 'Falou sobre o atendimento com um corretor.'
  when s ~ '^(valor(es)?|preços?)[?!. ]*$|\m(qual|quais|saber|informar|passar|enviar|mandar) (seria |seriam |é |são )?(o |os )?(valor(es)?|preços?)\M|\mquanto custa\M'
   then 'Perguntou sobre os valores.'
  when s ~ '\m(quando (será |é |vai ser )?(a entrega|entregam|entrega|entregue)|qual (é )?(a previsão|o prazo) de entrega)\M'
   then 'Perguntou sobre o prazo de entrega.'
  when s ~ '\m(aceita|aceitam|tem|faz|fazem) financiamento\M' then 'Perguntou sobre financiamento.'
  when s ~ '\m(qual|saber) (seria |é )?(a )?(metragem|área)\M' then 'Perguntou sobre a metragem.'
  when s ~ '^(para |pra )?morar[.! ]*$' then 'Disse que procura um imóvel para morar.'
  when s ~ '^(para |pra )?investir[.! ]*$' then 'Disse que procura um imóvel para investir.'
  when s ~ '^(sim[, ]+)?tenho interesse[.! ]*$' then 'Confirmou que tem interesse.'
  when s ~ '\m(quero|gostaria de|pode me passar|preciso de) (mais )?(informações|detalhes)\M'
   then 'Pediu mais informações sobre o empreendimento.'
  else null end;
end $$;
revoke all on function private.ar_context_line(text,text) from public,anon,authenticated;

create or replace function private.ar_context(cv bigint, phone text, project text, as_of timestamptz)
returns text language plpgsql stable strict set search_path=pg_catalog as $$
declare
 hub_id bigint; hub_phone text; focus text; line text;
begin
 if phone !~ '^([+]?55)?[1-9]{2}(9[0-9]{8}|[2-5][0-9]{7})$' then return null; end if;
 select l.id,regexp_replace(l.numero,'[^0-9]','','g'),e.nome
 into strict hub_id,hub_phone,focus
 from public.lead l left join public.empreendimento e
 on e.id=l.empreendimento_em_foco_id and e.id_empresa=l.id_empresa
 where l.id_empresa=19 and l.id_crm=cv::text and l.created_at<=as_of;
 if regexp_replace(phone,'^[+]?55([0-9]{10,11})$','\1') is distinct from
    regexp_replace(hub_phone,'^55([0-9]{10,11})$','\1')
 or lower(trim(focus)) is distinct from lower(regexp_replace(project,'^New Place Pinheirinho [12]$','New Place Pinheirinho','i'))
 then return null; end if;
 -- Select before rendering so a later withdrawal or unsupported event supersedes interest.
 select private.ar_context_line(h.event,h.quote) into line
 from private.qualification_v3_audit h
 where h.company_id=19 and h.lead_id=hub_id and h.created_at<=as_of
 and h.message_at between as_of-interval '7 days' and as_of and h.event<>'neutral'
 order by h.message_at desc,h.revision desc limit 1;
 return line;
exception
 when no_data_found or too_many_rows then return null;
 when others then
  raise warning 'ar_context unavailable (%)',sqlstate;
  return null;
end $$;
revoke all on function private.ar_context(bigint,text,text,timestamptz) from public,anon,authenticated;

do $$
declare fn text:=pg_get_functiondef('private.ar_new_lead_message(bigint,jsonb,text)'::regprocedure);
 anchor text:='coalesce(client,''Nome não informado''),';
 addition text:='private.ar_context(lead_id,phone,project,statement_timestamp()),';
begin
 if strpos(fn,addition)>0 then return; end if;
 if strpos(fn,anchor)=0 or strpos(fn,'private.ar_display_name')=0 then raise exception 'unexpected AR alert template'; end if;
 execute replace(fn,anchor,anchor||chr(10)||'  '||addition);
end $$;
