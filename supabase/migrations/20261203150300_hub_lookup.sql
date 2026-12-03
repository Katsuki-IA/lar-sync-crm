create index if not exists hub_human_legacy_conversation_key on public.n8n_chat_conversas (btrim(legacy_conversation_key),id_empresa) where type='human' and legacy_conversation_key is not null;
