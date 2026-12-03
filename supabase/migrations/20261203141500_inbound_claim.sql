create table if not exists private.wa_inbound_claim (
 phone_number_id text not null check (btrim(phone_number_id) <> ''),
 message_id text not null check (btrim(message_id) <> ''),
 execution_id text not null,
 claimed_at timestamptz not null default now(),
 primary key(phone_number_id,message_id)
);
revoke all on private.wa_inbound_claim from public, anon, authenticated;
