create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'atendente' check (role in ('admin', 'atendente', 'gerente')),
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
  role text not null default 'atendente' check (role in ('admin', 'atendente', 'gerente')),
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

/* Compatibilidade: bancos com estas tabelas criadas antes podem não ter
   todas as colunas; os índices/views abaixo dependem delas. */
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists role text not null default 'atendente';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists email text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'atendente', 'gerente'));
alter table public.memberships drop constraint if exists memberships_role_check;
alter table public.memberships add constraint memberships_role_check check (role in ('admin', 'atendente', 'gerente'));
create unique index if not exists profiles_email_unique_idx on public.profiles (lower(email)) where email is not null;
update public.profiles p set email = u.email from auth.users u where p.id = u.id and p.email is null;
alter table public.organizations add column if not exists niche text;
alter table public.organizations add column if not exists brand_color text;
alter table public.organizations add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.organizations add column if not exists created_at timestamptz not null default now();
alter table public.organizations add column if not exists updated_at timestamptz not null default now();
alter table public.memberships add column if not exists role text not null default 'atendente';
alter table public.memberships add column if not exists created_at timestamptz not null default now();
alter table public.messages add column if not exists organization_id text;
alter table public.messages add column if not exists contact_id text;
alter table public.messages add column if not exists author_role text;
alter table public.messages add column if not exists body text;
alter table public.messages add column if not exists created_at timestamptz not null default now();
alter table public.campaign_runs add column if not exists organization_id text;
alter table public.campaign_runs add column if not exists campaign text;
alter table public.campaign_runs add column if not exists created_at timestamptz not null default now();
alter table public.audit_log add column if not exists organization_id text;
alter table public.audit_log add column if not exists user_id uuid;
alter table public.audit_log add column if not exists action text;
alter table public.audit_log add column if not exists payload jsonb not null default '{}'::jsonb;
alter table public.audit_log add column if not exists created_at timestamptz not null default now();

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
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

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

-- Admins de qualquer organização podem localizar usuários pelo e-mail (cadastro de equipe).
drop policy if exists profiles_admin_select on public.profiles;
create policy profiles_admin_select on public.profiles
  for select to authenticated using (
    exists (
      select 1 from public.memberships m
      where m.user_id = auth.uid() and m.role = 'admin'
    )
  );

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

/* ------------------------------------------------------------------ */
/* Tabelas utilizadas pelo código (templates, respostas rápidas,      */
/* agendamento, cobranças, e-mail e campanhas do bridge)             */
/* ------------------------------------------------------------------ */
create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.quick_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  shortcut text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.scheduled_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  contact_id text not null,
  body text not null,
  send_at timestamptz not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  description text,
  amount numeric(12,2) not null default 0,
  pix_key text,
  br_code text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.email_campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  subject text,
  body text,
  recipients jsonb not null default '[]'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  name text not null,
  message_template text not null,
  total_cap integer not null default 50,
  daily_cap integer not null default 50,
  interval_seconds integer not null default 60,
  quiet_hours_start text not null default '22:00',
  quiet_hours_end text not null default '08:00',
  status text not null default 'draft',
  last_send_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_contacts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  contact_id text not null default '',
  phone text not null default '',
  name text not null default 'contato',
  status text not null default 'pending',
  error text,
  attempts integer not null default 0,
  last_attempt_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id text references public.organizations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  contact_id text,
  phone text,
  status text not null,
  error text,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.campaign_opt_out (
  id uuid primary key default gen_random_uuid(),
  organization_id text not null references public.organizations(id) on delete cascade,
  phone text not null,
  created_at timestamptz not null default now(),
  unique (organization_id, phone)
);

/* Compatibilidade: idem para as tabelas acima em bancos pré-existentes. */
alter table public.message_templates add column if not exists organization_id text;
alter table public.message_templates add column if not exists name text;
alter table public.message_templates add column if not exists text text;
alter table public.message_templates add column if not exists created_at timestamptz not null default now();
alter table public.quick_replies add column if not exists organization_id text;
alter table public.quick_replies add column if not exists shortcut text;
alter table public.quick_replies add column if not exists text text;
alter table public.quick_replies add column if not exists created_at timestamptz not null default now();
alter table public.scheduled_messages add column if not exists organization_id text;
alter table public.scheduled_messages add column if not exists contact_id text;
alter table public.scheduled_messages add column if not exists body text;
alter table public.scheduled_messages add column if not exists send_at timestamptz;
alter table public.scheduled_messages add column if not exists status text not null default 'pending';
alter table public.scheduled_messages add column if not exists created_at timestamptz not null default now();
alter table public.payment_requests add column if not exists organization_id text;
alter table public.payment_requests add column if not exists description text;
alter table public.payment_requests add column if not exists amount numeric(12,2) not null default 0;
alter table public.payment_requests add column if not exists pix_key text;
alter table public.payment_requests add column if not exists br_code text;
alter table public.payment_requests add column if not exists status text not null default 'pending';
alter table public.payment_requests add column if not exists created_at timestamptz not null default now();
alter table public.email_campaigns add column if not exists organization_id text;
alter table public.email_campaigns add column if not exists subject text;
alter table public.email_campaigns add column if not exists body text;
alter table public.email_campaigns add column if not exists recipients jsonb not null default '[]'::jsonb;
alter table public.email_campaigns add column if not exists status text not null default 'pending';
alter table public.email_campaigns add column if not exists created_at timestamptz not null default now();
alter table public.campaigns add column if not exists organization_id text;
alter table public.campaigns add column if not exists name text;
alter table public.campaigns add column if not exists message_template text;
alter table public.campaigns add column if not exists total_cap integer not null default 50;
alter table public.campaigns add column if not exists daily_cap integer not null default 50;
alter table public.campaigns add column if not exists interval_seconds integer not null default 60;
alter table public.campaigns add column if not exists quiet_hours_start text not null default '22:00';
alter table public.campaigns add column if not exists quiet_hours_end text not null default '08:00';
alter table public.campaigns add column if not exists status text not null default 'draft';
alter table public.campaigns add column if not exists last_send_at timestamptz;
alter table public.campaigns add column if not exists created_at timestamptz not null default now();
alter table public.campaigns add column if not exists updated_at timestamptz not null default now();
alter table public.campaign_contacts add column if not exists campaign_id uuid;
alter table public.campaign_contacts add column if not exists contact_id text not null default '';
alter table public.campaign_contacts add column if not exists phone text not null default '';
alter table public.campaign_contacts add column if not exists name text not null default 'contato';
alter table public.campaign_contacts add column if not exists status text not null default 'pending';
alter table public.campaign_contacts add column if not exists error text;
alter table public.campaign_contacts add column if not exists attempts integer not null default 0;
alter table public.campaign_contacts add column if not exists last_attempt_at timestamptz;
alter table public.campaign_contacts add column if not exists delivered_at timestamptz;
alter table public.campaign_contacts add column if not exists created_at timestamptz not null default now();
alter table public.campaign_contacts add column if not exists updated_at timestamptz not null default now();
alter table public.campaign_logs add column if not exists organization_id text;
alter table public.campaign_logs add column if not exists campaign_id uuid;
alter table public.campaign_logs add column if not exists contact_id text;
alter table public.campaign_logs add column if not exists phone text;
alter table public.campaign_logs add column if not exists status text;
alter table public.campaign_logs add column if not exists error text;
alter table public.campaign_logs add column if not exists sent_at timestamptz not null default now();
alter table public.campaign_logs add column if not exists created_at timestamptz not null default now();
alter table public.campaign_opt_out add column if not exists organization_id text;
alter table public.campaign_opt_out add column if not exists phone text;
alter table public.campaign_opt_out add column if not exists created_at timestamptz not null default now();

create index if not exists message_templates_org_idx on public.message_templates (organization_id, name);
create index if not exists quick_replies_org_idx on public.quick_replies (organization_id, shortcut);
create index if not exists scheduled_messages_org_status_idx on public.scheduled_messages (organization_id, status, send_at);
create index if not exists payment_requests_org_idx on public.payment_requests (organization_id, created_at desc);
create index if not exists campaigns_org_idx on public.campaigns (organization_id, created_at desc);
create index if not exists campaign_contacts_campaign_idx on public.campaign_contacts (campaign_id, status);
create index if not exists campaign_logs_campaign_idx on public.campaign_logs (campaign_id, created_at desc);

alter table public.message_templates enable row level security;
alter table public.quick_replies enable row level security;
alter table public.scheduled_messages enable row level security;
alter table public.payment_requests enable row level security;
alter table public.email_campaigns enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_contacts enable row level security;
alter table public.campaign_logs enable row level security;
alter table public.campaign_opt_out enable row level security;

drop policy if exists message_templates_member_all on public.message_templates;
create policy message_templates_member_all on public.message_templates
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists quick_replies_member_all on public.quick_replies;
create policy quick_replies_member_all on public.quick_replies
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists scheduled_messages_member_all on public.scheduled_messages;
create policy scheduled_messages_member_all on public.scheduled_messages
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists payment_requests_member_all on public.payment_requests;
create policy payment_requests_member_all on public.payment_requests
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists email_campaigns_member_all on public.email_campaigns;
create policy email_campaigns_member_all on public.email_campaigns
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists campaigns_member_all on public.campaigns;
create policy campaigns_member_all on public.campaigns
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

drop policy if exists campaign_contacts_member_all on public.campaign_contacts;
create policy campaign_contacts_member_all on public.campaign_contacts
  for all to authenticated
  using (exists (
    select 1 from public.campaigns c
    where c.id = campaign_contacts.campaign_id and public.is_org_member(c.organization_id)
  )) with check (exists (
    select 1 from public.campaigns c
    where c.id = campaign_contacts.campaign_id and public.is_org_member(c.organization_id)
  ));

drop policy if exists campaign_logs_member_all on public.campaign_logs;
create policy campaign_logs_member_all on public.campaign_logs
  for all to authenticated
  using (exists (
    select 1 from public.campaigns c
    where c.id = campaign_logs.campaign_id and public.is_org_member(c.organization_id)
  )) with check (exists (
    select 1 from public.campaigns c
    where c.id = campaign_logs.campaign_id and public.is_org_member(c.organization_id)
  ));

drop policy if exists campaign_opt_out_member_all on public.campaign_opt_out;
create policy campaign_opt_out_member_all on public.campaign_opt_out
  for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

grant select, insert, update, delete on public.message_templates to authenticated;
grant select, insert, update, delete on public.quick_replies to authenticated;
grant select, insert, update, delete on public.scheduled_messages to authenticated;
grant select, insert, update, delete on public.payment_requests to authenticated;
grant select, insert, update, delete on public.email_campaigns to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant select, insert, update, delete on public.campaign_contacts to authenticated;
grant select, insert, update, delete on public.campaign_logs to authenticated;
grant select, insert, update, delete on public.campaign_opt_out to authenticated;

/* Acesso de equipes derivado de memberships (nome usado pelo front).
   Em bancos onde já existe como TABELA, mantém a tabela e só completa
   as colunas; caso contrário, cria/atualiza como VIEW sobre memberships. */
do $$
declare
  kind "char";
begin
  select c.relkind into kind
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'user_organization_access';

  if kind is null then
    execute $v$create view public.user_organization_access as
      select m.organization_id, m.user_id, m.role, m.created_at
      from public.memberships m$v$;
  elsif kind = 'v' then
    execute $v$create or replace view public.user_organization_access as
      select m.organization_id, m.user_id, m.role, m.created_at
      from public.memberships m$v$;
  else
    execute 'alter table public.user_organization_access add column if not exists organization_id text';
    execute 'alter table public.user_organization_access add column if not exists user_id uuid';
    execute 'alter table public.user_organization_access add column if not exists role text not null default ''atendente''';
    execute 'alter table public.user_organization_access add column if not exists created_at timestamptz not null default now()';
  end if;
end $$;

create or replace function public.user_organization_access_insert()
returns trigger
language plpgsql
as $$
begin
  insert into public.memberships (organization_id, user_id, role)
  values (new.organization_id, new.user_id, coalesce(new.role, 'atendente'))
  on conflict (organization_id, user_id) do update set role = excluded.role;
  return new;
end;
$$;

do $$
declare
  kind "char";
begin
  select c.relkind into kind
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'user_organization_access';
  if kind = 'v' then
    execute 'drop trigger if exists user_organization_access_insert_trg on public.user_organization_access';
    execute 'create trigger user_organization_access_insert_trg instead of insert on public.user_organization_access for each row execute procedure public.user_organization_access_insert()';
  end if;
end $$;

create or replace function public.user_organization_access_delete()
returns trigger
language plpgsql
as $$
begin
  delete from public.memberships
  where organization_id = old.organization_id and user_id = old.user_id;
  return old;
end;
$$;

do $$
declare
  kind "char";
begin
  select c.relkind into kind
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'user_organization_access';
  if kind = 'v' then
    execute 'drop trigger if exists user_organization_access_delete_trg on public.user_organization_access';
    execute 'create trigger user_organization_access_delete_trg instead of delete on public.user_organization_access for each row execute procedure public.user_organization_access_delete()';
  end if;
end $$;

grant select, insert, delete on public.user_organization_access to authenticated;
