begin;
do $$
declare
 sample jsonb:='{"nome":"Evelyn Kamily","telefone":"+55 (41) 99999-1234","empreendimento":[{"nome":"BLISS CUORE"}]}';
 msg text; expected text;
begin
 msg:=private.ar_new_lead_message(41021,sample,'Cláudio Silva');
 expected:=E'🔔Novo lead do Bliss Cuore: 41021\n\nEvelyn Kamily\n\nhttps://wa.me/5541999991234?text='||
 'Ol%C3%A1%2C%20Evelyn%20Kamily%2C%20aqui%20%C3%A9%20o%20Cl%C3%A1udio%2C%20estou%20entrando%20em%20contato%20porque%20recebi%20seu%20pedido%20de%20informa%C3%A7%C3%B5es%20sobre%20o%20Bliss%20Cuore%2C%20correto%3F';
 if msg is distinct from expected then raise exception 'unexpected preview %',msg;end if;
 if private.ar_new_lead_message(1,'{}','Carlos') like '%wa.me%' then raise exception 'invalid phone';end if;
 msg:=private.ar_new_lead_message(2,(sample-'empreendimento')||'{"nome":"Ana & João"}','José Lima');
 if msg not like '%Ana%26%Jo%C3%A3o%empreendimento%3F' and msg not like '%Ana%26%Jo%C3%A3o%empreendimento%2C%20correto%3F'
  or msg like '%&text=%' then raise exception 'escaping';end if;
end $$;
do $$
declare msg text;
begin
 if exists(select from private.ar_event where lead=900004021) then raise exception 'busy';end if;
 insert into net._http_response(id,status_code,content) values(-1900421,200,'{"total":1,"leads":[{"idlead":900004021,"nome":"Cliente Teste","situacao":{"id":2},"corretor":{"id":318},"telefone":"41999991234","empreendimento":[{"nome":"BLISS CUORE"}]}]}');
 insert into private.ar_event(lead,request_id) values(900004021,-1900421);
 perform private.ar_process();
 select convert_from(h.body,'UTF8')::jsonb->>'text' into strict msg
 from private.ar_alert a join net.http_request_queue h on h.id=a.request_id
 join private.ar_pilot p on p.destination=convert_from(h.body,'UTF8')::jsonb->>'number'
 where a.lead=900004021 and a.broker=318;
 if msg not like '🔔Novo lead do Bliss Cuore: 900004021%Cliente Teste%https://wa.me/5541999991234?text=%Priscila%' then raise exception 'alert';end if;
end $$;
select true passed;
rollback;
