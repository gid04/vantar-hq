-- Key secrets live in Supabase Vault; HMAC verification happens inside Postgres.
-- The web app only ever holds the publishable key.
alter table public.api_keys drop column secret_enc;
alter table public.api_keys add column vault_secret_id uuid not null;

create or replace function public.create_api_key(p_venture_slug text, p_label text default null)
returns table (key_id text, secret text)
language plpgsql security definer set search_path = public, extensions as $$
declare v_venture uuid; v_slug text; v_sid uuid;
begin
  if not public.is_owner() then raise exception 'forbidden' using errcode = 'VA403'; end if;
  select id, slug into v_venture, v_slug from public.ventures where slug = p_venture_slug;
  if v_venture is null then raise exception 'unknown venture' using errcode = 'VA404'; end if;
  key_id := 'vk_' || left(regexp_replace(lower(v_slug), '[^a-z0-9]', '', 'g'), 16) || '_' || encode(gen_random_bytes(6), 'hex');
  secret := 'vs_' || rtrim(translate(encode(gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  v_sid := vault.create_secret(secret, key_id, 'Vantar ingest key');
  insert into public.api_keys (id, venture_id, vault_secret_id, label) values (key_id, v_venture, v_sid, p_label);
  return next;
end $$;

create or replace function public.revoke_api_key(p_key_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'forbidden' using errcode = 'VA403'; end if;
  update public.api_keys set revoked_at = now() where id = p_key_id and revoked_at is null;
end $$;

create or replace function public.ingest(p_key_id text, p_ts bigint, p_sig text, p_body text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  k record; v_secret text; v_payload jsonb; v_events jsonb; v_n int; v_stored int;
begin
  if abs(extract(epoch from now())::bigint - p_ts) > 300 then
    raise exception 'stale timestamp' using errcode = 'VA401';
  end if;
  select id, venture_id, vault_secret_id, revoked_at into k from public.api_keys where id = p_key_id;
  if k.id is null or k.revoked_at is not null then
    raise exception 'invalid credentials' using errcode = 'VA401';
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where id = k.vault_secret_id;
  if v_secret is null or encode(hmac(p_ts::text || '.' || p_body, v_secret, 'sha256'), 'hex') <> lower(p_sig) then
    raise exception 'invalid credentials' using errcode = 'VA401';
  end if;

  begin
    v_payload := p_body::jsonb;
  exception when others then
    raise exception 'invalid JSON' using errcode = 'VA400';
  end;
  v_events := case when jsonb_typeof(v_payload -> 'events') = 'array' then v_payload -> 'events' else jsonb_build_array(v_payload) end;
  v_n := jsonb_array_length(v_events);
  if v_n = 0 or v_n > 100 then raise exception 'send 1 to 100 events' using errcode = 'VA400'; end if;

  begin
    with ins as (
      insert into public.events (venture_id, key_id, client_event_id, type, occurred_at, amount_minor, currency,
                                 metric_name, metric_value, title, detail, meta)
      select k.venture_id, k.id,
             coalesce(e ->> 'id', encode(digest(p_sig || ':' || ord, 'sha256'), 'hex')),
             e ->> 'type',
             coalesce((e ->> 'occurred_at')::timestamptz, now()),
             (e ->> 'amount_minor')::bigint,
             upper(e ->> 'currency'),
             e -> 'metric' ->> 'name',
             (e -> 'metric' ->> 'value')::double precision,
             left(e ->> 'title', 200),
             left(e ->> 'detail', 4000),
             coalesce(e -> 'meta', '{}'::jsonb)
      from jsonb_array_elements(v_events) with ordinality as t(e, ord)
      on conflict (venture_id, client_event_id) do nothing
      returning 1
    )
    select count(*) into v_stored from ins;
  exception when check_violation or invalid_text_representation or numeric_value_out_of_range
            or invalid_datetime_format or datetime_field_overflow then
    raise exception 'invalid event: %', sqlerrm using errcode = 'VA400';
  end;

  update public.api_keys set last_used_at = now() where id = k.id;
  update public.ventures set last_seen_at = now() where id = k.venture_id;
  return jsonb_build_object('received', v_n, 'stored', v_stored);
end $$;

revoke execute on function public.create_api_key(text, text) from public, anon;
revoke execute on function public.revoke_api_key(text) from public, anon;
revoke execute on function public.ingest(text, bigint, text, text) from public;
grant execute on function public.create_api_key(text, text) to authenticated;
grant execute on function public.revoke_api_key(text) to authenticated;
grant execute on function public.ingest(text, bigint, text, text) to anon, authenticated;

-- Owner can list keys; secrets stay in Vault, which clients cannot read.
create policy owner_read on public.api_keys for select to authenticated using (public.is_owner());
revoke all on public.api_keys from anon;
