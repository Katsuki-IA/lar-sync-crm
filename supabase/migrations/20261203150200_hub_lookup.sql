create index if not exists hub_human_conversation_key on public.n8n_chat_conversas (btrim(conversation_key),id_empresa) where type='human' and conversation_key is not null;
