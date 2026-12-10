create table private.visit_templates(waba text primary key, request_id bigint, checked_at timestamptz, today text, tomorrow text);
create table private.visit_delivery(
 id bigint generated always as identity primary key, company bigint not null, lead bigint not null,
 appointment bigint not null, visit_day date not null, visit_time time not null,
 body text not null, claimed_at timestamptz default now(), meta_id text unique,
 cv_state text, attempts int default 0, next_try timestamptz default now(),
 unique(company,lead,appointment,visit_day,visit_time));
revoke all on private.visit_templates,private.visit_delivery from public,anon,authenticated;
create function private.refresh_visit_templates() returns void language plpgsql set search_path='' as $$
begin
 insert into private.visit_templates(waba,request_id)
 select waba_id::text,net.http_get('https://graph.facebook.com/v23.0/'||waba_id||'/message_templates?name=lembrete_agendamento&fields=name,status,language,components',
 headers:=jsonb_build_object('Authorization','Bearer '||whatsapp_access_token))
 from (select distinct on (waba_id) waba_id,whatsapp_access_token from public.credentials where waba_id::text ~ '^[0-9]+$' and nullif(whatsapp_access_token,'') is not null order by waba_id,updated_at desc) c
 on conflict(waba) do update set request_id=excluded.request_id;
end $$;
create function private.read_visit_templates() returns void language plpgsql set search_path='' as $$
declare r record; j jsonb;
begin
 for r in select t.waba,n.content from private.visit_templates t join net._http_response n on n.id=t.request_id where n.status_code=200 loop
 begin
 j:=r.content::jsonb;
 update private.visit_templates set checked_at=now(),request_id=null,
 (today,tomorrow)=(select max(b->>'text') filter(where a->>'name'='lembrete_agendamento_hoje' and b->>'text'='Olá {{1}}, tudo bem? Sua visita está marcada para hoje às {{2}}. Confirma sua presença?'),
 max(b->>'text') filter(where a->>'name'='lembrete_agendamento')
 from jsonb_array_elements(j->'data') a cross join lateral jsonb_array_elements(a->'components') b
 where a->>'status'='APPROVED' and a->>'language'='pt_BR' and b->>'type'='BODY')
 where waba=r.waba;
 exception when others then raise warning 'Visit template response unavailable'; end;
 end loop;
end $$;
revoke all on function private.refresh_visit_templates(),private.read_visit_templates() from public,anon,authenticated;
select cron.schedule('visit-template-refresh','30 11 * * *','select private.refresh_visit_templates()');
select cron.schedule('visit-template-read','35 11 * * *','select private.read_visit_templates()');
CREATE OR REPLACE FUNCTION public.send_agendamento_reminder()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tomorrow date;
  v_record record;
  v_payload jsonb;
  v_webhook_url text := 'https://n8n2.katsuki.com.br/webhook/followup_agendamento';
BEGIN
  v_tomorrow := (now() at time zone 'America/Sao_Paulo')::date + 1;

  RAISE NOTICE 'Checking agendamentos for tomorrow: %', v_tomorrow;

  FOR v_record IN
    SELECT
      a.*,
      l.nome as lead_nome,
      l.numero as lead_numero,
      e.nome as empreendimento_nome,
      c.whatsapp_access_token,
      c.whatsapp_business_id
    FROM agendamento a
    LEFT JOIN lead l ON a.id_lead::text = l.id::text
    LEFT JOIN empreendimento e ON a.id_empreendimento::text = e.id::text
    LEFT JOIN credentials c ON a.id_empresa = c.id_empresa
    LEFT JOIN private.visit_templates t ON t.waba=c.waba_id::text
    WHERE (a.day=v_tomorrow OR (a.day=v_tomorrow-1 AND a.day+a.time>clock_timestamp() at time zone 'America/Sao_Paulo'
       AND t.today IS NOT NULL AND t.checked_at>now()-interval '25 hours'))
      AND NOT EXISTS (select from private.visit_delivery d where (d.company,d.lead,d.appointment,d.visit_day,d.visit_time)=(a.id_empresa,a.id_lead,a.id,a.day,a.time))
      AND a.deleted_at IS NULL
  LOOP
    v_payload := jsonb_build_object(
      'agendamento', jsonb_build_object(
        'id', v_record.id,
        'nome', COALESCE(v_record.lead_nome, 'Cliente'),
        'numero', COALESCE(v_record.lead_numero, ''),
        'empreendimento', COALESCE(v_record.empreendimento_nome, ''),
        'data_formatada', TO_CHAR(v_record.day::date, 'DD/MM/YYYY'),
        'hora_formatada', COALESCE(TO_CHAR(v_record.time, 'HH24"h"MI'), ''),
        'data_agendamento', v_record.day || 'T' || COALESCE(v_record.time::text, '00:00:00'),
        'whatsapp_access_token', COALESCE(v_record.whatsapp_access_token, ''),
        'whatsapp_business_id', COALESCE(v_record.whatsapp_business_id, '')
      )
    );

    RAISE NOTICE 'Sending reminder for agendamento % to %', v_record.id, v_record.lead_nome;

    PERFORM net.http_post(
      url := v_webhook_url,
      body := v_payload,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  END LOOP;
END;
$function$
;
-- Transition from the previous sender, which only recorded the Meta ID.
insert into private.visit_delivery(company,lead,appointment,visit_day,visit_time,body,meta_id,cv_state)
select distinct on(h.event_key) a.id_empresa,a.id_lead,a.id,a.day,a.time,h.body,substr(h.event_key,16),'legacy'
from public.agendamento a join private.ai_realtime_history h on h.company_id=a.id_empresa and h.lead_id=a.id_lead
where a.day=(now() at time zone 'America/Sao_Paulo')::date+1 and h.event_key like 'visit-reminder:%'
and (h.occurred_at at time zone 'America/Sao_Paulo')::date=a.day-1
and strpos(h.body,to_char(a.time,'HH24"h"MI'))>0 and a.deleted_at is null
order by h.event_key,a.id on conflict do nothing;
