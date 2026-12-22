with changed as (
  update public.lead as l
     set status = case when l.status = 'Visita Agendada' then l.status else 'agendando' end,
         tipo_agendamento = coalesce(l.tipo_agendamento, 'Presencial')
   where l.id = $1::bigint and l.id_empresa = $2::bigint
   returning l.id, l.id_empresa, l.status, l.tipo_agendamento
)
select $1::bigint as expected_id, $2::bigint as expected_company, changed.*
  from (values (1)) as input(n) left join changed on true;
