create index if not exists hub_chat_digits on public.n8n_chat_conversas (regexp_replace(coalesce(numero,''),'[^0-9]','','g'),id_empresa);
