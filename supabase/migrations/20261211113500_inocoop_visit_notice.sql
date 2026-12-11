-- Inocoop only. A reservation survives an uncertain HTTP response.
create table private.inocoop_visit_notice (
 delivery_id bigint primary key references private.visit_delivery(id),
 appointment bigint not null, visit_day date not null, visit_time time not null,
 reserved_at timestamptz not null default now(), sent_at timestamptz, receipt text,
 unique(appointment,visit_day,visit_time)
);
alter table private.inocoop_visit_notice enable row level security;
revoke all on private.inocoop_visit_notice from public,anon,authenticated;

create function private.inocoop_visit_yes(reply text) returns boolean
language sql immutable strict set search_path='' as $fn$
 with clean as (
 select btrim(regexp_replace(translate(lower(reply),'áàãâéêíóôõúç','aaaaeeiooouc'),
 '[[:space:],.!;:👍🏻🏼🏽🏾🏿✅🙏😊🙂🤝❤️]+',' ','g')) s
 )
 select strpos(reply,'?')=0 and (
 btrim(reply) in ('👍','👍🏻','👍🏼','👍🏽','👍🏾','👍🏿','✅') or
 s ~ '^(oi |ola |opa )?(bom dia |boa tarde |boa noite )?(sim |claro |com certeza )?(sim|claro|confirmo( sim)?( (a |minha |a minha )?(visita|presenca|ida|participacao|presenca na visita))?|confirmad[oa]|presenca confirmada|visita confirmada|pode confirmar sim|confirmamos|confirmo que vou|sim vou sim|(esta |ta |tudo )confirmad[oa]|pode confirmar( a visita| minha presenca)?|estarei (la|presente|ai)|vou (sim|estar (la|ai|presente)|comparecer|ir|la|ai)|vou|vamos( sim|estar la)?|iremos|irei( sim| comparecer)?|pode contar comigo|com certeza|combinado|tudo certo|esta de pe|ta de pe)( sim)?( obrigado| obrigada| valeu| ate la| nos vemos la| bom dia| boa tarde| boa noite)*$'
 ) from clean
$fn$;
revoke all on function private.inocoop_visit_yes(text) from public,anon,authenticated;

create view private.inocoop_visit_candidates as
select d.id delivery_id,a.id appointment,a.day visit_day,a.time visit_time,
 e.id_group destination,l.nome visitor,l.numero phone,p.nome project
from private.visit_delivery d
join public.agendamento a on a.id=d.appointment and a.id_empresa=d.company and a.id_lead=d.lead
 and a.day=d.visit_day and a.time=d.visit_time and a.deleted_at is null
join public.lead l on l.id=d.lead and l.id_empresa=d.company
join public.empresa_dados e on e.id=d.company
left join public.empreendimento p on p.id=a.id_empreendimento and p.id_empresa=d.company
join private.ai_realtime_history h on h.company_id=d.company and h.lead_id=d.lead
 and h.event_key='visit-reminder:'||d.meta_id and h.role='assistant'
cross join lateral (
 select min(m.occurred_at) filter(where m.role='assistant') next_out,
 max(m.occurred_at) filter(where m.role='user') last_in
 from private.ai_realtime_history m where m.company_id=d.company and m.lead_id=d.lead and m.occurred_at>h.occurred_at
) bound
cross join lateral (
 select string_agg(m.body,' ' order by m.occurred_at,m.event_key) reply
 from private.ai_realtime_history m where m.company_id=d.company and m.lead_id=d.lead
 and m.role='user' and m.occurred_at>h.occurred_at and (bound.next_out is null or m.occurred_at<bound.next_out)
) turn
where d.company=25 and d.meta_id is not null and d.cv_state is distinct from 'legacy'
 and e.id_group ~ '^[0-9-]+@g[.]us$'
 and d.visit_day+d.visit_time > (now() at time zone 'America/Sao_Paulo')
 and bound.last_in between now()-interval '15 minutes' and now()-interval '25 seconds'
 and not exists(select 1 from private.ai_realtime_history x where x.company_id=d.company and x.lead_id=d.lead and x.role='user' and x.occurred_at>bound.next_out and not private.inocoop_visit_yes(x.body) and lower(trim(x.body)) !~ '^(obrigad[oa]|valeu|ok|até lá)[!. ]*$')
 and private.inocoop_visit_yes(turn.reply)
 and not exists(select 1 from private.inocoop_visit_notice n where n.appointment=d.appointment and n.visit_day=d.visit_day and n.visit_time=d.visit_time)
 and not exists(select 1 from public.agendamento b where b.id_empresa=25 and b.id_lead=d.lead and b.id<>a.id and b.deleted_at is null and b.day in (a.day,a.day-1,a.day+1) and b.day+b.time>(now() at time zone 'America/Sao_Paulo'));
revoke all on private.inocoop_visit_candidates from public,anon,authenticated;
