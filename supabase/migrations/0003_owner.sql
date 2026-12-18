-- The owner account is recognised by email when it first signs in.
create table public.app_config (id boolean primary key default true check (id), owner_email text not null);
alter table public.app_config enable row level security;

create or replace function public.claim_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = (select lower(owner_email) from public.app_config) then
    insert into public.owners (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.claim_owner() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.claim_owner();

-- Set once, out of band:  insert into public.app_config (owner_email) values ('you@example.com');
