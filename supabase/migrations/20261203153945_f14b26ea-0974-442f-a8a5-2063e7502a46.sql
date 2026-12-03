create table public.integracao_tokens (id text primary key, token text not null, created_at timestamptz not null default now());
revoke all on public.integracao_tokens from anon, authenticated, public;
grant all on public.integracao_tokens to service_role;
alter table public.integracao_tokens enable row level security;