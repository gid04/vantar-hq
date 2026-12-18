-- Vantar HQ core schema
create extension if not exists pgcrypto;

create table public.branches (
  id text primary key,
  name text not null,
  sort int not null default 0
);

insert into public.branches (id, name, sort) values
  ('studios', 'Vantar Studios', 1),
  ('construction', 'Vantar Construction & Housing', 2),
  ('sports', 'Vantar Sports', 3),
  ('funding', 'Vantar Funding & Hub', 4);

create table public.ventures (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  branch_id text not null references public.branches(id),
  kind text not null default 'own' check (kind in ('own', 'client')),
  status text not null default 'active' check (status in ('idea', 'building', 'active', 'paused', 'archived')),
  default_currency text not null default 'XOF',
  repos text[] not null default '{}',
  url text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Per-venture ingest credentials. secret is AES-256-GCM encrypted by the app
-- (VANTAR_KEY_ENCRYPTION_SECRET), never stored in clear.
create table public.api_keys (
  id text primary key,                      -- public key id, e.g. vk_konta_ab12cd34
  venture_id uuid not null references public.ventures(id) on delete cascade,
  secret_enc text not null,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references public.ventures(id) on delete cascade,
  key_id text references public.api_keys(id),
  client_event_id text,                     -- idempotency key from the reporter
  type text not null check (type in ('revenue','expense','metric','milestone','blocker','blocker_resolved','deploy','heartbeat','note')),
  occurred_at timestamptz not null default now(),
  received_at timestamptz not null default now(),
  amount_minor bigint,                      -- money in minor units (e.g. kobo, cents); XOF has none
  currency text,
  metric_name text,
  metric_value double precision,
  title text,
  detail text,
  meta jsonb not null default '{}'::jsonb,
  unique (venture_id, client_event_id)
);
create index events_venture_time on public.events (venture_id, occurred_at desc);
create index events_type_time on public.events (type, occurred_at desc);
create index events_key on public.events (key_id);

-- Things Gideon tracks by hand: tasks, blockers, personal items, budget lines.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid references public.ventures(id) on delete set null,
  scope text not null default 'business' check (scope in ('business','personal')),
  kind text not null default 'task' check (kind in ('task','blocker','goal','budget')),
  title text not null,
  notes text,
  status text not null default 'open' check (status in ('open','doing','done','dropped')),
  priority int not null default 2 check (priority between 1 and 3),
  due_on date,
  amount_minor bigint,
  currency text,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index items_venture on public.items (venture_id);
create index api_keys_venture on public.api_keys (venture_id);
create index ventures_branch on public.ventures (branch_id);

-- Lock everything down: only the service role (server) and the owner account read/write.
alter table public.branches enable row level security;
alter table public.ventures enable row level security;
alter table public.api_keys enable row level security;
alter table public.events enable row level security;
alter table public.items enable row level security;

create table public.owners (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.owners enable row level security;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.owners where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

create policy owner_all on public.branches for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.ventures for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.events   for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.items    for all to authenticated using (public.is_owner()) with check (public.is_owner());
-- api_keys: no client policy at all; only the server (service role) touches it.
create policy owner_read on public.owners for select to authenticated using (user_id = (select auth.uid()));

insert into public.ventures (slug, name, branch_id, kind, repos, url) values
  ('konta', 'Konta', 'studios', 'own', '{gid04/Konta,gid04/konta-admin,gid04/konta-website}', null),
  ('amsquare', 'AMSquare', 'studios', 'own', '{gid04/AMSquare,gid04/AMSquare_website}', 'https://entreprise.amsquare.xyz'),
  ('doomscroll', 'doomscroll', 'studios', 'own', '{gid04/doomscroll}', null),
  ('shepherd', 'Shepherd', 'studios', 'own', '{gid04/shepherd-app,gid04/shepherd-website}', null),
  ('portfolio', 'Portfolio', 'studios', 'own', '{gid04/my_portfolio}', null),
  ('mabat-media', 'Mabat Media', 'studios', 'client', '{gid04/mabat-media,gid04/Mabat-vid-website,gid04/mabat-media-admin}', null);
