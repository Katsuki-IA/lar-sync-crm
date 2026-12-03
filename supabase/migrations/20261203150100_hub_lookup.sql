create index if not exists hub_transport_time on public.wa_messages (tenant_id,sent_at) where direction='outbound' and raw->>'source'='hub_human';
