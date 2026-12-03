create index if not exists hub_human_wa_user_id on public.n8n_chat_conversas (btrim(wa_user_id),id_empresa) where type='human' and wa_user_id is not null;
