create or replace function public.wa_apply_latest_status()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  update public.wa_messages m
  set status_current = case
        when new.status in ('sent', 'delivered', 'read') then
          case
            when new.status = 'read' or m.status_current = 'read' or m.read_at is not null then 'read'
            when new.status = 'delivered' or m.status_current = 'delivered' or m.delivered_at is not null then 'delivered'
            else 'sent'
          end
        when new.status = 'failed' then 'failed'
        else m.status_current
      end,
      status_last_at = greatest(m.status_last_at, coalesce(new.timestamp_meta, now())),
      sent_at = case when new.status = 'sent' then least(m.sent_at, new.timestamp_meta) else m.sent_at end,
      delivered_at = case when new.status = 'delivered' then least(m.delivered_at, new.timestamp_meta) else m.delivered_at end,
      read_at = case when new.status = 'read' then least(m.read_at, new.timestamp_meta) else m.read_at end,
      failed_at = case when new.status = 'failed' then coalesce(new.timestamp_meta, m.failed_at) else m.failed_at end,
      error_code = coalesce(new.error_code, m.error_code),
      error_message = coalesce(new.error_message, m.error_message),
      updated_at = now()
  where m.phone_number_id = new.phone_number_id
    and m.message_id = new.message_id;
  return new;
end;
$function$;
