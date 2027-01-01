-- Body as Temple — database schema
-- Run once on a fresh Supabase project. Then set private.config values (push_url, push_secret).

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ───────────── Profiles (public face of a user) ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text check (char_length(display_name) <= 60),
  bio text check (char_length(bio) <= 500),
  avatar_url text check (char_length(avatar_url) <= 500),
  is_public boolean not null default true,
  showcase jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: read public or own" on public.profiles for select to authenticated
  using (is_public or id = auth.uid());
create policy "profiles: insert own" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ───────────── Private per-user app data (synced blob) ─────────────
create table if not exists public.user_data (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
create policy "user_data: own" on public.user_data for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────── Blocks ─────────────
create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid() references auth.users on delete cascade,
  blocked_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
alter table public.blocks enable row level security;
create policy "blocks: own" on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ───────────── Direct messages (text only) ─────────────
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null default auth.uid() references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_recipient_idx on public.messages (recipient_id, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);
alter table public.messages enable row level security;
create policy "messages: participants read" on public.messages for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "messages: send" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid() and recipient_id <> auth.uid()
    and not exists (select 1 from public.blocks b where b.blocker_id = recipient_id and b.blocked_id = auth.uid())
  );
create policy "messages: recipient marks read" on public.messages for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;
alter publication supabase_realtime add table public.messages;

-- ───────────── Push subscriptions ─────────────
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy "push: own read" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "push: own delete" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

create or replace function public.register_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from push_subscriptions where endpoint = p_endpoint;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth);
end $$;
revoke execute on function public.register_push(text, text, text) from public, anon;
grant execute on function public.register_push(text, text, text) to authenticated;

-- ───────────── Notification preferences (each type opt-in separately) ─────────────
create table if not exists public.notif_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  tz text not null default 'America/Chicago',
  eat_start int not null default 780,      -- minutes after midnight (1:00 PM)
  eat_end int not null default 1020,       -- 5:00 PM
  fasting boolean not null default false,  -- window opens / closes
  messages boolean not null default true,  -- new DM
  workout_reminders boolean not null default false, -- did / didn't train today
  workout_time int not null default 1080,  -- 6:00 PM check
  goal_alerts boolean not null default false,       -- goal reached / improvements
  encouragement boolean not null default false,     -- daily encouraging message
  encourage_time int not null default 480, -- 8:00 AM
  checkins boolean not null default false,          -- log meals / journal nudges
  checkin_time int not null default 1230,  -- 8:30 PM
  rest_days int[] not null default '{3,6}', -- Mon=0 … Sun=6
  updated_at timestamptz not null default now()
);
alter table public.notif_settings enable row level security;
create policy "notif_settings: own" on public.notif_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.notif_log (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, day)
);
alter table public.notif_log enable row level security; -- no policies: definer functions only

-- ───────────── Private config + push dispatch ─────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.config (key text primary key, value text not null);

create or replace function private.send_push(p_user uuid, p_title text, p_body text, p_url text default '/', p_tag text default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare subs jsonb; v_url text; v_secret text;
begin
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
    into subs from push_subscriptions where user_id = p_user;
  if subs is null then return; end if;
  select value into v_url from private.config where key = 'push_url';
  select value into v_secret from private.config where key = 'push_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('subs', subs, 'payload',
      jsonb_build_object('title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 10000
  );
end $$;

create or replace function private.mark(p_user uuid, p_kind text, p_day date)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into notif_log (user_id, kind, day) values (p_user, p_kind, p_day) on conflict do nothing;
  return found;
end $$;

-- Called by the push endpoint to drop expired subscriptions.
create or replace function public.prune_push(p_secret text, p_endpoints text[])
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if p_secret is distinct from (select value from private.config where key = 'push_secret') then
    raise exception 'forbidden';
  end if;
  delete from push_subscriptions where endpoint = any(p_endpoints);
end $$;
revoke execute on function public.prune_push(text, text[]) from public;
grant execute on function public.prune_push(text, text[]) to anon, authenticated;

-- New DM → push to recipient (if they allow message notifications)
create or replace function private.on_message() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare v_pref boolean; v_name text;
begin
  select messages into v_pref from notif_settings where user_id = new.recipient_id;
  if v_pref is false then return new; end if;
  select coalesce(nullif(display_name, ''), username, 'New message') into v_name from profiles where id = new.sender_id;
  perform private.send_push(new.recipient_id, coalesce(v_name, 'New message'), left(new.body, 140),
    '/?view=messages&with=' || new.sender_id, 'dm-' || new.sender_id);
  return new;
end $$;
drop trigger if exists messages_push on public.messages;
create trigger messages_push after insert on public.messages for each row execute function private.on_message();

-- Client-triggered goal / improvement alerts (deduped per day per message)
create or replace function public.notify_me(p_kind text, p_title text, p_body text)
returns boolean language plpgsql security definer set search_path = public, private as $$
declare v_pref boolean; v_tz text;
begin
  if auth.uid() is null or p_kind not in ('goal', 'improvement') then return false; end if;
  select goal_alerts, tz into v_pref, v_tz from notif_settings where user_id = auth.uid();
  if v_pref is not true then return false; end if;
  if not private.mark(auth.uid(), p_kind || ':' || md5(p_title || p_body), (now() at time zone v_tz)::date) then return false; end if;
  perform private.send_push(auth.uid(), left(p_title, 80), left(p_body, 200), '/?view=progress', p_kind);
  return true;
end $$;
revoke execute on function public.notify_me(text, text, text) from public, anon;
grant execute on function public.notify_me(text, text, text) to authenticated;

-- Send yourself a test notification
create or replace function public.test_push()
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if auth.uid() is null then return; end if;
  perform private.send_push(auth.uid(), 'Notifications are on 🙌', 'You''ll get the reminders you picked. Keep showing up.', '/', 'test');
end $$;
revoke execute on function public.test_push() from public, anon;
grant execute on function public.test_push() to authenticated;

-- ───────────── Scheduler: runs every 5 minutes ─────────────
create or replace function private.fmt_min(m int) returns text language sql immutable as $$
  select to_char(make_time(m / 60 % 24, m % 60, 0), 'FMHH12:MI AM')
$$;

create or replace function private.tick() returns void
language plpgsql security definer set search_path = public, private as $$
declare
  r record; lt timestamp; lm int; ld date; dow int; v_done boolean; v_meals boolean; v_name text;
  encourage text[] := array[
    'Your body is a temple — every rep today is an act of stewardship.',
    'Small, faithful steps add up. Show up for 20 minutes today.',
    'Discipline is remembering what you want most. You''ve got this.',
    'Strength grows in the moments you think you can''t keep going.',
    'Progress, not perfection. One good choice at a time.',
    'Fuel well, move well, rest well. Today is a fresh start.',
    'You don''t have to be extreme, just consistent.',
    'Be proud of how far you''ve come — and keep going.',
    'Drink water, breathe deep, and take the next step.',
    'The hardest part is starting. Start, and momentum will follow.'
  ];
begin
  for r in
    select s.* from notif_settings s
    where exists (select 1 from push_subscriptions p where p.user_id = s.user_id)
  loop
    begin
      lt := now() at time zone r.tz;
    exception when others then
      lt := now() at time zone 'America/Chicago';
    end;
    lm := extract(hour from lt)::int * 60 + extract(minute from lt)::int;
    ld := lt::date;
    dow := (extract(dow from lt)::int + 6) % 7;

    if r.fasting then
      if lm >= r.eat_start and lm < r.eat_start + 15 and private.mark(r.user_id, 'eat_open', ld) then
        perform private.send_push(r.user_id, 'Eating window is open 🍽️',
          'Break your fast with something nourishing. Window closes at ' || private.fmt_min(r.eat_end) || '.', '/?view=meals', 'fast');
      end if;
      if lm >= r.eat_end - 30 and lm < r.eat_end - 15 and private.mark(r.user_id, 'eat_soon', ld) then
        perform private.send_push(r.user_id, '30 minutes left to eat ⏳',
          'Get your last meal in — your fast begins at ' || private.fmt_min(r.eat_end) || '.', '/?view=meals', 'fast');
      end if;
      if lm >= r.eat_end and lm < r.eat_end + 15 and private.mark(r.user_id, 'eat_close', ld) then
        perform private.send_push(r.user_id, 'Fasting window started 🌙',
          'Eating window is closed. Next window opens at ' || private.fmt_min(r.eat_start) || '. Stay strong!', '/', 'fast');
      end if;
    end if;

    if r.workout_reminders and lm >= r.workout_time and lm < r.workout_time + 15 then
      select exists (
        select 1 from user_data u, jsonb_object_keys(coalesce(u.data -> 'wkDone', '{}'::jsonb)) k
        where u.user_id = r.user_id and k like ld::text || '%'
      ) into v_done;
      if v_done then
        if private.mark(r.user_id, 'workout', ld) then
          perform private.send_push(r.user_id, 'Workout done — well done! 💪',
            'You showed up today. Recover well and refuel.', '/?view=progress', 'workout');
        end if;
      elsif not (dow = any(r.rest_days)) then
        if private.mark(r.user_id, 'workout', ld) then
          perform private.send_push(r.user_id, 'Still time to train today 🏋️',
            'Even 20 minutes counts. Open today''s plan and get one set in.', '/?view=train', 'workout');
        end if;
      end if;
    end if;

    if r.encouragement and lm >= r.encourage_time and lm < r.encourage_time + 15
       and private.mark(r.user_id, 'encourage', ld) then
      perform private.send_push(r.user_id, 'Daily encouragement ✨',
        encourage[1 + (extract(doy from lt)::int % array_length(encourage, 1))], '/', 'encourage');
    end if;

    if r.checkins and lm >= r.checkin_time and lm < r.checkin_time + 15 then
      select exists (
        select 1 from user_data u, jsonb_array_elements(coalesce(u.data -> 'meals', '[]'::jsonb)) m
        where u.user_id = r.user_id and m ->> 'date' = ld::text
      ) into v_meals;
      if private.mark(r.user_id, 'checkin', ld) then
        if v_meals then
          perform private.send_push(r.user_id, 'Evening check-in 📝',
            'Meals logged — nice! Take a minute to journal one win from today.', '/?view=journal', 'checkin');
        else
          perform private.send_push(r.user_id, 'Evening check-in 📝',
            'You haven''t logged meals today. A quick log keeps your progress honest.', '/?view=meals', 'checkin');
        end if;
      end if;
    end if;
  end loop;

  delete from notif_log where day < current_date - 14;
end $$;

select cron.schedule('bat-tick', '*/5 * * * *', 'select private.tick()');

-- ───────────── Avatar storage ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
