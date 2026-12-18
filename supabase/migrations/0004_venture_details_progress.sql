alter table public.ventures add column if not exists description text;
alter table public.items add column if not exists progress int not null default 0 check (progress between 0 and 100);
alter table public.items add column if not exists updated_at timestamptz not null default now();
