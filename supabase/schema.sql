create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'atendente' check (role in ('admin', 'atendente')),
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id text primary key,
  name text not null,
  slug text not null unique,
  niche text,
  brand_color text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  organization_id text not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'atendente' check (role in ('admin', 'atendente')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  contact_id text not null,
  author_role text not null check (author_role in ('contact', 'ai', 'human', 'system')),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.campaign_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  campaign text not null,
  channel text not null default 'whatsapp',
  total integer not null default 0,
  sent integer not null default 0,
  replies integer not null default 0,
  booked integer not null default 0,
  status text not null default 'running',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  organization_id text references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_org_contact_idx on public.messages (organization_id, contact_id, created_at);
create index if not exists campaign_runs_org_idx on public.campaign_runs (organization_id, created_at desc);
create index if not exists audit_log_org_idx on public.audit_log (organization_id, created_at desc);

create or replace function public.is_org_member(org text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(org text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = auth.uid() and m.role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.organizations (id, name, slug, niche, brand_color, data)
values
  ('dourados', 'Dourados Odontologia', 'dourados-odontologia', 'Odontologia', '#0D9488', '{}'::jsonb),
  ('vida', 'Clínica Vida & Saúde', 'clinica-vida-saude', 'Clínica Médica', '#2563EB', '{}'::jsonb),
  ('autocenter', 'AutoCenter Express', 'autocenter-express', 'Oficina Mecânica', '#EA580C', '{}'::jsonb),
  ('linuxis', 'Linuxis', 'linuxis-marketing', 'Marketing Digital', '#7C3AED', '{}'::jsonb)
on conflict (id) do nothing;

create or replace function public.claim_demo_accounts()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  insert into public.memberships (organization_id, user_id, role)
  select id, auth.uid(), 'admin'
  from public.organizations
  where id in ('dourados', 'vida', 'autocenter', 'linuxis')
  on conflict do nothing;
end;
$$;

revoke all on function public.claim_demo_accounts() from public;
grant execute on function public.claim_demo_accounts() to authenticated;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.messages enable row level security;
alter table public.campaign_runs enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists org_member_select on public.organizations;
create policy org_member_select on public.organizations
  for select to authenticated using (public.is_org_member(id));

drop policy if exists org_admin_update on public.organizations;
create policy org_admin_update on public.organizations
  for update to authenticated using (public.is_org_admin(id)) with check (public.is_org_admin(id));

drop policy if exists memberships_self_select on public.memberships;
create policy memberships_self_select on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_org_admin(organization_id));

drop policy if exists memberships_self_insert on public.memberships;
create policy memberships_self_insert on public.memberships
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists memberships_admin_delete on public.memberships;
create policy memberships_admin_delete on public.memberships
  for delete to authenticated using (public.is_org_admin(organization_id));

drop policy if exists messages_member_select on public.messages;
create policy messages_member_select on public.messages
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists messages_member_insert on public.messages;
create policy messages_member_insert on public.messages
  for insert to authenticated with check (public.is_org_member(organization_id));

drop policy if exists messages_member_update on public.messages;
create policy messages_member_update on public.messages
  for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists campaigns_member_select on public.campaign_runs;
create policy campaigns_member_select on public.campaign_runs
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists campaigns_member_insert on public.campaign_runs;
create policy campaigns_member_insert on public.campaign_runs
  for insert to authenticated with check (public.is_org_member(organization_id));

drop policy if exists campaigns_member_update on public.campaign_runs;
create policy campaigns_member_update on public.campaign_runs
  for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists audit_member_select on public.audit_log;
create policy audit_member_select on public.audit_log
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists audit_member_insert on public.audit_log;
create policy audit_member_insert on public.audit_log
  for insert to authenticated with check (public.is_org_member(organization_id));

grant usage on schema public to authenticated;
grant select, insert, update on public.organizations to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert, update on public.campaign_runs to authenticated;
grant select, insert on public.audit_log to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.memberships to authenticated;
