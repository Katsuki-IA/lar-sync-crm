begin;
do $$
declare msg text; fixture jsonb:='[{"idlead":41066,"nome":"GABRIEL LUCAS","corretor":{"id":318},"situacao":{"id":4,"nome":"Em Atendimento"},"empreendimento":[{"nome":"NEW PLACE PINHEIRINHO 2"}]}]';
begin
 msg:=private.ar_first_message('Nivaldo','GABRIEL LUCAS','NEW PLACE PINHEIRINHO 2',41066,1);
 if msg is distinct from E'Oi, Nivaldo! Conseguiu falar com Gabriel Lucas?\n\nEle é o lead do New Place Pinheirinho.\n\nLead: 41066' then raise exception 'first reminder';end if;
 if private.ar_first_message('JOESSI','ANA DE LIMA',null,11,2) is distinct from E'Oi, Joessi! Deu certo o contato com Ana de Lima?\n\nLead: 11' then raise exception 'missing project';end if;
 if private.ar_display_name('RESIDENCIAL TORRE 2',true)<>'Residencial Torre 2' then raise exception 'project number';end if;
 if private.ar_first_message('Cláudio',null,null,12,1)<>E'Oi, Cláudio! Conseguiu falar com o cliente?\n\nLead: 12' then raise exception 'missing name';end if;
 msg:=private.ar_query_text(fixture,'all',null,0,localtimestamp);
 if msg not like '%Gabriel Lucas%New Place Pinheirinho%' or msg like '%🧪%' then raise exception 'query';end if;
 msg:=ar317.ar_query_text('[]'::jsonb,'menu',null,0,localtimestamp);
 if msg not like 'Oi, Gabriela!%' or msg like '%MENU%' then raise exception 'menu';end if;
 if (select count(*) from pg_proc where pronamespace in ('private'::regnamespace,'ar317'::regnamespace)
 and proname='ar_first_tick' and prosrc like '%private.ar_first_message(%' and prosrc not like '%Atribuição detectada%')<>2 then raise exception 'missing pilot';end if;
end $$;
select true passed;
rollback;
