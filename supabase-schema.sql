-- FitTrack sync schema — v2 (2026-08-18): one row set per user, protected by row-level security.
-- Run in Supabase: SQL Editor → New query → paste → Run. Safe to run on a fresh project AND
-- on a project that already has the v1 single-user `records` table (it upgrades in place:
-- existing rows are handed to the first account ever created — the owner).

create table if not exists public.records (
  user_id uuid    not null default auth.uid(),
  store   text    not null,
  id      text    not null,
  data    jsonb,
  up      bigint  not null,          -- client timestamp (ms); last write wins
  deleted boolean not null default false,
  primary key (user_id, store, id)
);

-- v1 → v2 upgrade (only runs when the old table has no user_id column)
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'records' and column_name = 'user_id') then
    alter table public.records add column user_id uuid;
    update public.records
       set user_id = (select id from auth.users order by created_at asc limit 1)
     where user_id is null;
    alter table public.records alter column user_id set not null;
    alter table public.records alter column user_id set default auth.uid();
    alter table public.records drop constraint if exists records_pkey;
    alter table public.records add primary key (user_id, store, id);
  end if;
end $$;

create index if not exists records_user_up_idx on public.records (user_id, up);

-- Every signed-in user sees and writes only their own rows.
alter table public.records enable row level security;
drop policy if exists "authenticated full access" on public.records;   -- v1 policy
drop policy if exists "own rows" on public.records;
create policy "own rows" on public.records
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- v3 stage 4 (2026-08-18): coach usage log — written by the `coach` Edge Function with the
-- service role (per-user daily quota + cost visibility). Users can read their own rows.
create table if not exists public.ai_usage (
  id            bigint generated always as identity primary key,
  user_id       uuid        not null,
  at            timestamptz not null default now(),
  model         text,
  kind          text,
  input_tokens  integer     not null default 0,
  output_tokens integer     not null default 0,
  cache_read    integer     not null default 0
);
create index if not exists ai_usage_user_at_idx on public.ai_usage (user_id, at);
alter table public.ai_usage enable row level security;
drop policy if exists "own usage" on public.ai_usage;
create policy "own usage" on public.ai_usage for select to authenticated using (user_id = auth.uid());

-- v3 stage 5 (2026-08-19): plan sharing by email + invite-only sign-up.

-- A share is a SNAPSHOT of a plan addressed to an email. The recipient sees it on their
-- next launch and imports a copy (source 'shared'); their logs stay their own.
create table if not exists public.plan_shares (
  id         uuid        primary key default gen_random_uuid(),
  from_user  uuid        not null default auth.uid(),
  from_email text,
  to_email   text        not null,
  plan       jsonb       not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  status     text
);
create index if not exists plan_shares_to_idx on public.plan_shares (lower(to_email), claimed_at);
alter table public.plan_shares enable row level security;
drop policy if exists "share sender" on public.plan_shares;
create policy "share sender" on public.plan_shares for all to authenticated
  using (from_user = auth.uid()) with check (from_user = auth.uid());
drop policy if exists "share recipient read" on public.plan_shares;
create policy "share recipient read" on public.plan_shares for select to authenticated
  using (lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "share recipient claim" on public.plan_shares;
create policy "share recipient claim" on public.plan_shares for update to authenticated
  using (lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Invites: any signed-in user can create codes; a code is consumed by the sign-up that uses it.
create table if not exists public.invites (
  code       text        primary key,
  created_by uuid        not null default auth.uid(),
  created_at timestamptz not null default now(),
  note       text,
  used_by    uuid,
  used_at    timestamptz
);
alter table public.invites enable row level security;
drop policy if exists "invites owner" on public.invites;
create policy "invites owner" on public.invites for all to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

-- Anonymous pre-check so the sign-up form can say "invalid code" before submitting.
create or replace function public.invite_valid(p_code text) returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from public.invites where code = upper(trim(p_code)) and used_by is null);
$$;
grant execute on function public.invite_valid(text) to anon, authenticated;

-- The gate: every sign-up after the first account must carry a valid, unused invite code in
-- its metadata (the app sends {invite_code} with the sign-up). The first user (the owner) is exempt.
create or replace function public.check_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if (select count(*) from auth.users) = 0 then return new; end if;
  v_code := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  if v_code = '' or not exists (select 1 from public.invites i where i.code = v_code and i.used_by is null) then
    raise exception 'INVITE_REQUIRED';
  end if;
  update public.invites set used_by = new.id, used_at = now() where code = v_code;
  return new;
end $$;
drop trigger if exists check_invite_trg on auth.users;
create trigger check_invite_trg before insert on auth.users
  for each row execute function public.check_invite();

-- v3 stage 7 (2026-08-19): progress photos in Storage. Each user's images live under
-- photos/{user_id}/{photo_id}.jpg; the photo's metadata syncs through `records` like everything else.
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
drop policy if exists "photos own" on storage.objects;
create policy "photos own" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- TRAIN TOGETHER (2026-12-01) — paste this whole block into the SQL editor once.
-- Safe to run again (also upgrades an earlier version of this block). Two tables:
--   partners : a request from one person to another, by their exact sign-in email. The other
--              person accepts or declines; answering binds the row to their ACCOUNT (to_user),
--              so a later change of email address never moves a partnership to someone else.
--              Nothing here lists or searches users.
--   together : "do today's workout with me", sent only to an ACCEPTED partner (one per
--              partner per day). Each person logs their own workout; when they finish, each
--              writes a small summary of their own side (from_result / to_result).
-- Everything a client could fake (who sent it, from which email, to which account, the status,
-- the other side's result) is forced by the triggers below, and row-level security limits
-- every row to its two accounts.
-- ============================================================================
create table if not exists public.partners (
  id         uuid        primary key default gen_random_uuid(),
  from_user  uuid        not null default auth.uid(),
  from_email text,
  to_email   text        not null,
  to_user    uuid,
  status     text        not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique (from_user, to_email)
);
alter table public.partners add column if not exists to_user uuid;
alter table public.partners enable row level security;

create or replace function public.partners_before_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  new.from_user  := auth.uid();
  new.from_email := lower(coalesce(auth.email(), ''));
  new.to_email   := lower(trim(coalesce(new.to_email, '')));
  new.to_user    := null;
  new.status     := 'pending';
  new.created_at := now();
  if length(new.to_email) > 254 or new.to_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'BAD_EMAIL'; end if;
  if new.to_email = new.from_email then raise exception 'CANNOT_PARTNER_YOURSELF'; end if;
  if (select count(*) from public.partners p where p.from_user = auth.uid() and p.status = 'pending') >= 20 then
    raise exception 'TOO_MANY_REQUESTS';
  end if;
  return new;
end $$;
drop trigger if exists partners_before_insert_trg on public.partners;
create trigger partners_before_insert_trg before insert on public.partners
  for each row execute function public.partners_before_insert();

-- only the addressee can update (RLS below), only to answer a pending request, and answering
-- stamps their account id on the row
create or replace function public.partners_before_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.from_user <> old.from_user or new.from_email is distinct from old.from_email
     or new.to_email <> old.to_email or new.created_at <> old.created_at then
    raise exception 'ONLY_STATUS_CAN_CHANGE';
  end if;
  if old.status <> 'pending' or old.to_user is not null or new.status not in ('accepted','declined') then
    raise exception 'ONLY_PENDING_TO_ACCEPTED_OR_DECLINED';
  end if;
  new.to_user := auth.uid();
  return new;
end $$;
drop trigger if exists partners_before_update_trg on public.partners;
create trigger partners_before_update_trg before update on public.partners
  for each row execute function public.partners_before_update();

drop policy if exists "partners read" on public.partners;
create policy "partners read" on public.partners for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid()
    or (to_user is null and status = 'pending' and to_email = lower(coalesce(auth.email(), ''))));
drop policy if exists "partners ask" on public.partners;
create policy "partners ask" on public.partners for insert to authenticated
  with check (from_user = auth.uid());
drop policy if exists "partners answer" on public.partners;
create policy "partners answer" on public.partners for update to authenticated
  using (to_user is null and status = 'pending' and to_email = lower(coalesce(auth.email(), '')))
  with check (to_user = auth.uid());
-- removing: the addressee always; the requester only while not declined (a declined row stays,
-- so the unique key stops the same request being sent again and again)
drop policy if exists "partners remove" on public.partners;
create policy "partners remove" on public.partners for delete to authenticated
  using (to_user = auth.uid()
    or (to_user is null and status = 'pending' and to_email = lower(coalesce(auth.email(), '')))
    or (from_user = auth.uid() and status <> 'declined'));

create table if not exists public.together (
  id          uuid        primary key default gen_random_uuid(),
  from_user   uuid        not null default auth.uid(),
  from_email  text,
  to_email    text        not null,
  to_user     uuid,
  day         date        not null,
  plan_id     text,
  day_key     text,
  partner_id  uuid,
  workout     jsonb       not null,
  status      text        not null default 'pending' check (status in ('pending','started','declined')),
  from_result jsonb,
  to_result   jsonb,
  created_at  timestamptz not null default now()
);
alter table public.together add column if not exists to_user uuid;
alter table public.together add column if not exists plan_id text;
alter table public.together add column if not exists day_key text;
alter table public.together add column if not exists partner_id uuid; -- insert-only: which partnership the sender means (cleared by the trigger)
create unique index if not exists together_once_a_day on public.together (from_user, to_user, day);
alter table public.together enable row level security;

create or replace function public.together_before_insert() returns trigger
language plpgsql set search_path = public as $$
declare me text := lower(coalesce(auth.email(), '')); other uuid; other_email text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  new.from_user   := auth.uid();
  new.from_email  := me;
  new.to_email    := lower(trim(coalesce(new.to_email, '')));
  new.status      := 'pending';
  new.from_result := null;
  new.to_result   := null;
  new.created_at  := now();
  new.plan_id     := left(coalesce(new.plan_id, ''), 80);
  new.day_key     := left(coalesce(new.day_key, ''), 40);
  if new.day is null or new.day < current_date - 1 or new.day > current_date + 1 then raise exception 'INVITE_IS_FOR_TODAY'; end if;
  if jsonb_typeof(new.workout) is distinct from 'object' or length(new.workout::text) > 20000 then raise exception 'WORKOUT_TOO_BIG'; end if;
  -- the addressee is the ACCOUNT of the accepted partnership the sender names (either direction),
  -- never matched by email text
  select case when p.from_user = auth.uid() then p.to_user else p.from_user end,
         case when p.from_user = auth.uid() then p.to_email else p.from_email end
    into other, other_email
    from public.partners p
   where p.id = new.partner_id and p.status = 'accepted' and p.to_user is not null
     and (p.from_user = auth.uid() or p.to_user = auth.uid());
  if other is null or other = auth.uid() then raise exception 'NOT_A_PARTNER'; end if;
  new.to_user    := other;
  new.to_email   := lower(coalesce(other_email, ''));
  new.partner_id := null;
  return new;
end $$;
drop trigger if exists together_before_insert_trg on public.together;
create trigger together_before_insert_trg before insert on public.together
  for each row execute function public.together_before_insert();

-- the sender may only write from_result; the addressee only answers (status) and writes to_result
create or replace function public.together_before_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.from_user <> old.from_user or new.from_email is distinct from old.from_email
     or new.to_email <> old.to_email or new.to_user is distinct from old.to_user or new.day <> old.day
     or new.workout <> old.workout or new.plan_id is distinct from old.plan_id or new.day_key is distinct from old.day_key
     or new.partner_id is distinct from old.partner_id or new.created_at <> old.created_at then
    raise exception 'READ_ONLY_FIELDS';
  end if;
  if auth.uid() = old.from_user then
    if new.status <> old.status or new.to_result is distinct from old.to_result then raise exception 'SENDER_WRITES_ONLY_FROM_RESULT'; end if;
  elsif auth.uid() = old.to_user then
    if new.from_result is distinct from old.from_result then raise exception 'ADDRESSEE_CANNOT_WRITE_FROM_RESULT'; end if;
    if new.status <> old.status and not (old.status = 'pending' and new.status in ('started','declined')) then raise exception 'BAD_STATUS_CHANGE'; end if;
    if new.to_result is not null and new.status <> 'started' then raise exception 'RESULT_NEEDS_STARTED'; end if;
  else
    raise exception 'NOT_YOURS';
  end if;
  if (new.from_result is not null and jsonb_typeof(new.from_result) <> 'object')
     or (new.to_result is not null and jsonb_typeof(new.to_result) <> 'object') then raise exception 'RESULT_MUST_BE_OBJECT'; end if;
  if length(coalesce(new.from_result::text, '')) > 20000 or length(coalesce(new.to_result::text, '')) > 20000 then raise exception 'RESULT_TOO_BIG'; end if;
  return new;
end $$;
drop trigger if exists together_before_update_trg on public.together;
create trigger together_before_update_trg before update on public.together
  for each row execute function public.together_before_update();

drop policy if exists "together read" on public.together;
create policy "together read" on public.together for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists "together send" on public.together;
create policy "together send" on public.together for insert to authenticated
  with check (from_user = auth.uid());
drop policy if exists "together update" on public.together;
create policy "together update" on public.together for update to authenticated
  using (from_user = auth.uid() or to_user = auth.uid())
  with check (from_user = auth.uid() or to_user = auth.uid());
-- the sender can withdraw an invite nobody has answered yet; anything else runs out with its day
drop policy if exists "together withdraw" on public.together;
create policy "together withdraw" on public.together for delete to authenticated
  using (from_user = auth.uid() and status = 'pending');

grant select, insert, update, delete on public.partners, public.together to authenticated;

-- upgrade from the first version of this block: rows answered/sent before to_user existed
alter table public.partners disable trigger partners_before_update_trg;
update public.partners p set to_user = u.id from auth.users u
 where p.to_user is null and p.status <> 'pending' and lower(u.email) = p.to_email;
alter table public.partners enable trigger partners_before_update_trg;
alter table public.together disable trigger together_before_update_trg;
update public.together t set to_user = u.id from auth.users u
 where t.to_user is null and lower(u.email) = t.to_email
   and t.id = (select d.id from public.together d where d.from_user = t.from_user and d.to_email = t.to_email
                and d.day = t.day and d.to_user is null order by d.created_at, d.id limit 1)
   and not exists (select 1 from public.together d where d.from_user = t.from_user and d.to_user = u.id and d.day = t.day);
alter table public.together enable trigger together_before_update_trg;
drop index if exists public.together_to_idx;
create index if not exists together_to_user_idx on public.together (to_user, day);
