-- ============================================================================
-- Integração Google (Agenda + Meu Negócio)
-- Rode este SQL no Supabase SQL Editor se quiser persistir os tokens no
-- Supabase. Sem estas tabelas, o bridge usa server/.google-tokens.json.
-- ATENÇÃO: o token é gravado apenas pelo bridge usando a SERVICE ROLE KEY.
-- O RLS abaixo impede qualquer leitura/escrita pelo cliente (anon/autenticado).
-- ============================================================================

create table if not exists public.google_tokens (
  organization_id text primary key,
  account_email text,
  access_token text,
  refresh_token text,
  expiry timestamptz,
  scope text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.google_tokens enable row level security;

-- Nenhuma policy: apenas a service_role (que ignora RLS) acessa esta tabela.

-- Cache opcional de avaliações do Google Meu Negócio.
create table if not exists public.google_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null,
  location_id text not null,
  review_id text not null,
  author text,
  rating int,
  comment text,
  create_time timestamptz,
  replied boolean not null default false,
  reply_text text,
  synced_at timestamptz not null default now(),
  unique (organization_id, location_id, review_id)
);

alter table public.google_reviews enable row level security;

drop policy if exists "google_reviews_select_members" on public.google_reviews;
create policy "google_reviews_select_members" on public.google_reviews
  for select using (
    organization_id in (
      select organization_id from public.memberships where user_id = auth.uid()
    )
  );
