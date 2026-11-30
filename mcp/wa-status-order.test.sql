begin;
do $test$
declare
  msg text := 'status-test-' || gen_random_uuid();
  state public.wa_messages;
  ev record;
begin
  insert into public.wa_messages(phone_number_id, message_id, direction)
    values ('test-one', msg, 'outbound'), ('test-two', msg, 'outbound');
  for ev in select * from (values ('read', 3), ('sent', 1), ('delivered', 2), ('read', 3)) as e(status, minute)
  loop
    perform public.insert_wa_status_event('test-one', msg, null, ev.status,
      '2026-01-01'::timestamptz + ev.minute * interval '1 minute', null, null, msg || ev.status, '{}'::jsonb);
  end loop;
  select * into strict state from public.wa_messages where phone_number_id='test-one' and message_id=msg;
  if state.status_current is distinct from 'read' or state.read_at is distinct from state.status_last_at
     or state.sent_at is distinct from state.read_at - interval '2 minutes'
     or state.delivered_at is distinct from state.read_at - interval '1 minute'
     or exists (select 1 from public.wa_messages where phone_number_id='test-two' and message_id=msg and read_at is not null) then
    raise exception 'Out-of-order delivery, duplicate or phone isolation regression';
  end if;
  perform public.insert_wa_status_event('test-two', msg, null, 'failed', now(),
    'test', 'test error', msg || 'failed', '{}'::jsonb);
  if not exists (select 1 from public.wa_messages where phone_number_id='test-two' and message_id=msg
                 and status_current='failed' and failed_at is not null and error_code='test') then
    raise exception 'Failure event regression';
  end if;
end;
$test$;
rollback;
