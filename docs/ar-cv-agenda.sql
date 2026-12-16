-- Read-only candidate agenda from a v1 lead. No names, descriptions or phone numbers stored.
-- CV timestamps are interpreted as local São Paulo time. Recheck the lead before delivery.
create or replace function private.ar_cv_agenda(l jsonb, as_of timestamptz)
returns table(lead bigint, broker int, task bigint, kind text, starts_at timestamptz, state text)
language sql stable strict security invoker set search_path=pg_catalog as $$
 with raw as (
  select (l->>'idlead')::bigint lid, (l#>>'{corretor,id}')::int bid,
   (t->>'id')::bigint tid,
   case when t->>'nome' like 'Visita. Lead #'||(l->>'idlead')||',%' then 'visit'
        when t->>'nome' like 'Tarefa do whatsapp.%' then 'whatsapp'
        else 'other' end category,
   case when t->>'data' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'
     and pg_input_is_valid(t->>'data','timestamp')
     then (t->>'data')::timestamp at time zone 'America/Sao_Paulo' end dt,
   nullif(t->>'data_cancelamento','') is not null cancelled,
   nullif(t->>'data_conclusao','') is not null completed
  from jsonb_array_elements(case when jsonb_typeof(l->'tarefa')='array' then l->'tarefa' else '[]'::jsonb end) t
  where t->>'id' ~ '^[1-9][0-9]{0,16}$' and l->>'idlead' ~ '^[1-9][0-9]{0,16}$'
   and l#>>'{corretor,id}' ~ '^[1-9][0-9]{0,8}$'
   and l#>>'{situacao,id}' ~ '^[1-9][0-9]*$' and l#>>'{situacao,id}' not in ('3','6')
 )
 select lid,bid,tid,category,dt,
  case when cancelled then 'cancelled' when completed then 'completed'
   when dt is null or count(*) over(partition by tid)>1 then 'review'
   when dt<=as_of then 'past_open' else 'upcoming' end
 from raw
$$;
revoke all on function private.ar_cv_agenda(jsonb,timestamptz) from public,anon,authenticated;
