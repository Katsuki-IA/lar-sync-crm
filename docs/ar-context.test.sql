begin;
do $$
declare sample record; msg text; payload jsonb;
begin
 if exists(select from (values
  ('information','Qual seria o valor?', 'Perguntou sobre os valores.'),
  ('information','Qual a metragem?', 'Perguntou sobre a metragem.'),
  ('information','Não quero saber o preço.',null),
  ('information','Isso mesmo',null),
  ('information','Ficou fora o valor',null),
  ('withdrawal','Qual o valor?',null),
  ('opt_out','Qual o valor?',null),
  ('visit','Amanhã de manhã','Conversou sobre uma visita.'),
  ('simulation','Simular','Conversou sobre uma simulação.')
 ) v(kind,s,expected) where private.ar_context_line(kind,s) is distinct from expected)
 then raise exception 'context line'; end if;
 -- Read-only integration check against an available recent pilot example.
 select a.lead,p.phone,p.projects[1] project,x.line into sample
 from private.ar_alert a join private.ar_cv_portfolio p using(lead)
 cross join lateral (select private.ar_context(a.lead,p.phone,p.projects[1],statement_timestamp()) line) x
 where x.line is not null limit 1;
 if found then
  payload:=jsonb_build_object('nome','Ana','telefone',sample.phone,'empreendimento',
    jsonb_build_array(jsonb_build_object('nome',sample.project)));
  msg:=private.ar_new_lead_message(sample.lead,payload,'Carlos');
  if strpos(msg,E'\n\nAna\n\n'||sample.line||E'\n\nhttps://wa.me/')=0 or
     replace(msg,sample.line||E'\n\n','') is distinct from
     replace(private.ar_new_lead_message(-1,payload,'Carlos'),': -1',': '||sample.lead)
  then raise exception 'alert placement or link changed';end if;
  if private.ar_context(sample.lead,'11999990000',sample.project,now()) is not null or
     private.ar_context(sample.lead,sample.phone,'Unrelated',now()) is not null or
     private.ar_context(sample.lead,sample.phone,sample.project,now()+interval '8 days') is not null
  then raise exception 'identity or freshness guard';end if;
 end if;
end $$;
select true passed;
rollback;
