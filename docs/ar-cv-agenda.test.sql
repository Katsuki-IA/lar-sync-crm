-- Run after ar-cv-agenda.sql in the same transaction. All data is synthetic.
do $$
declare
 d timestamptz := '2026-12-16 12:00:00-03';
 l jsonb := '{"idlead":1,"corretor":{"id":318},"situacao":{"id":9},"tarefa":[
 {"id":1,"nome":"Visita. Lead #1, A","data":"2026-12-16 19:00:00"},
 {"id":2,"nome":"Visita. Lead #1, A","data":"2026-12-16 10:00:00"},
 {"id":3,"data_cancelamento":{"data_cad":"2026-12-01"}},
 {"id":4,"data_conclusao":"2026-12-01"},
 {"id":5,"data":"2026-02-31 19:00:00"},
 {"id":6,"data":"2026-12-20 10:00:00","nome":"Tarefa do whatsapp. Lead #1"},
 {"id":7,"data":"2026-12-20 10:00:00"},{"id":7,"data":"2026-12-21 10:00:00"}]}';
begin
 if (select array_agg(state order by task) from private.ar_cv_agenda(l,d))
 is distinct from array['upcoming','past_open','cancelled','completed','review','upcoming','review','review']
 then raise exception 'states';end if;
 if (select count(*) from private.ar_cv_agenda(l,d) where kind='visit' and state='upcoming'
 and starts_at='2026-12-16 22:00:00+00')<>1 then raise exception 'visit';end if;
 if exists(select from private.ar_cv_agenda(l-'corretor',d))
 or exists(select from private.ar_cv_agenda(l-'tarefa',d))
 or exists(select from private.ar_cv_agenda(jsonb_set(l,'{situacao,id}','6'),d))
 or exists(select from private.ar_cv_agenda(jsonb_set(l,'{situacao,id}','3'),d))
 then raise exception 'scope';end if;
end $$;
