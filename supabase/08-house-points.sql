-- =====================================================================
-- Dismissal Magic — House Points (step 8)
--
--   Five houses: phoenixes, falcons, turtles, dolphins, lions.
--   Each house has groups (a group leader is a teacher). Each group has
--   students (first name + last initial is the plan).
--
--   Classroom / kid page = anyone with the school code. They can see a
--     group's names and whether each kid has entered points this week,
--     and add ONE entry per kid per week, up to the week's max.
--   Group leaders = the school PIN (same PIN as the School Dashboard).
--     They set up houses, groups and kids, set the max, reopen an entry,
--     and print who is missing.
--   The hallway screen only ever gets house TOTALS, never names.
--
-- All tables are locked (RLS on, no policies, no grants). The browser can
-- only use the hp_ functions below, which check the code or PIN.
--
-- Run once in Supabase → SQL Editor, after 01–07. Safe to run again.
-- =====================================================================

create table if not exists public.hp_config (
  code        text primary key,
  enabled     boolean not null default true,
  max_default int     not null default 20 check (max_default between 1 and 999),
  tz          text    not null default 'America/New_York',
  updated_at  timestamptz not null default now()
);

create table if not exists public.hp_week_max (
  code       text not null,
  week_start date not null,
  max_points int  not null check (max_points between 1 and 999),
  primary key (code, week_start)
);

create table if not exists public.hp_groups (
  id         uuid primary key default gen_random_uuid(),
  code       text not null,
  house      text not null check (house in ('phoenixes','falcons','turtles','dolphins','lions')),
  name       text not null check (char_length(name) between 1 and 40),
  sort       int  not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists hp_groups_code_idx on public.hp_groups (code, house, sort);

create table if not exists public.hp_students (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.hp_groups(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  sort       int  not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists hp_students_group_idx on public.hp_students (group_id, sort);

create table if not exists public.hp_entries (
  student_id uuid not null references public.hp_students(id) on delete cascade,
  week_start date not null,
  points     int  not null check (points between 0 and 999),
  created_at timestamptz not null default now(),
  primary key (student_id, week_start)
);
create index if not exists hp_entries_week_idx on public.hp_entries (week_start);

alter table public.hp_config   enable row level security;
alter table public.hp_week_max enable row level security;
alter table public.hp_groups   enable row level security;
alter table public.hp_students enable row level security;
alter table public.hp_entries  enable row level security;
revoke all on public.hp_config, public.hp_week_max, public.hp_groups, public.hp_students, public.hp_entries from anon, authenticated;


-- Helpers (not callable from the browser) -------------------------------
-- Monday of this week, in the school's time zone.
create or replace function public.hp__week(p_code text)
returns date language sql stable security definer set search_path = public as $$
  select date_trunc('week', now() at time zone coalesce(
    (select tz from public.hp_config where code = upper(trim(p_code))), 'America/New_York'))::date
$$;

create or replace function public.hp__max(p_code text, p_week date)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(
    (select max_points from public.hp_week_max where code = upper(trim(p_code)) and week_start = p_week),
    (select max_default from public.hp_config where code = upper(trim(p_code))),
    20)
$$;

-- PIN check, reusing the School Dashboard PIN (wrong tries count toward its lock).
create or replace function public.hp__pin_ok(p_code text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.bus_check_pin(upper(trim(p_code)), p_pin)::jsonb;
  if coalesce((r->>'ok')::boolean, false) then
    insert into public.hp_config (code) values (upper(trim(p_code))) on conflict (code) do nothing;
  end if;
  return r;
end $$;

-- Clean a typed name: trim, squeeze spaces, max 40 characters.
create or replace function public.hp__clean(p text)
returns text language sql immutable as $$
  select left(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'), 40)
$$;

revoke execute on function public.hp__week(text)            from public, anon, authenticated;
revoke execute on function public.hp__max(text, date)       from public, anon, authenticated;
revoke execute on function public.hp__pin_ok(text, text)    from public, anon, authenticated;
revoke execute on function public.hp__clean(text)           from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Classroom side (school code only)
-- ---------------------------------------------------------------------

-- Houses and their groups, for the "pick your house, pick your group" steps.
create or replace function public.hp_get_houses(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date := public.hp__week(v_code);
  c public.hp_config%rowtype;
begin
  select * into c from public.hp_config where code = v_code;
  if not found then return jsonb_build_object('ok', true, 'enabled', false, 'groups', '[]'::jsonb); end if;
  return jsonb_build_object(
    'ok', true, 'enabled', c.enabled, 'week_start', v_week, 'max', public.hp__max(v_code, v_week),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'house', g.house, 'name', g.name,
        'kids', (select count(*) from public.hp_students s where s.group_id = g.id and s.active),
        'done', (select count(*) from public.hp_students s join public.hp_entries e on e.student_id = s.id
                 where s.group_id = g.id and s.active and e.week_start = v_week))
        order by g.house, g.sort, g.name)
      from public.hp_groups g where g.code = v_code), '[]'::jsonb));
end $$;

-- One group's kid page: names and whether each has entered this week.
create or replace function public.hp_get_group(p_code text, p_group uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date := public.hp__week(v_code);
  g public.hp_groups%rowtype;
begin
  select * into g from public.hp_groups where id = p_group and code = v_code;
  if not found then return jsonb_build_object('ok', false, 'error', 'group_not_found'); end if;
  if not coalesce((select enabled from public.hp_config where code = v_code), false) then
    return jsonb_build_object('ok', false, 'error', 'points_off');
  end if;
  return jsonb_build_object(
    'ok', true, 'week_start', v_week, 'max', public.hp__max(v_code, v_week),
    'group', jsonb_build_object('id', g.id, 'house', g.house, 'name', g.name),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'points', e.points) order by s.sort, s.name)
      from public.hp_students s
      left join public.hp_entries e on e.student_id = s.id and e.week_start = v_week
      where s.group_id = g.id and s.active), '[]'::jsonb));
end $$;

-- A kid enters their points. Once per week, 0..max.
create or replace function public.hp_submit(p_code text, p_group uuid, p_student uuid, p_points int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date := public.hp__week(v_code);
  v_max  int  := public.hp__max(v_code, v_week);
begin
  if not exists (
    select 1 from public.hp_students s join public.hp_groups g on g.id = s.group_id
    join public.hp_config c on c.code = g.code
    where s.id = p_student and s.active and g.id = p_group and g.code = v_code and c.enabled) then
    return jsonb_build_object('ok', false, 'error', 'student_not_found');
  end if;
  if p_points is null or p_points < 0 then return jsonb_build_object('ok', false, 'error', 'points_invalid'); end if;
  if p_points > v_max then return jsonb_build_object('ok', false, 'error', 'too_many', 'max', v_max); end if;
  insert into public.hp_entries (student_id, week_start, points) values (p_student, v_week, p_points)
  on conflict (student_id, week_start) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'already_entered'); end if;
  return jsonb_build_object('ok', true, 'points', p_points);
end $$;

-- House totals for the hallway screen. No names.
create or replace function public.hp_totals(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date := public.hp__week(v_code);
begin
  if not coalesce((select enabled from public.hp_config where code = v_code), false) then
    return jsonb_build_object('ok', true, 'enabled', false);
  end if;
  return jsonb_build_object('ok', true, 'enabled', true, 'week_start', v_week,
    'totals', (select jsonb_object_agg(h, coalesce(t, 0)) from (
      select h.h, (select sum(e.points) from public.hp_groups g
                   join public.hp_students s on s.group_id = g.id
                   join public.hp_entries e on e.student_id = s.id and e.week_start = v_week
                   where g.code = v_code and g.house = h.h) as t
      from unnest(array['phoenixes','falcons','turtles','dolphins','lions']) as h(h)) x));
end $$;


-- ---------------------------------------------------------------------
-- Group leader side (school code + PIN)
-- ---------------------------------------------------------------------

-- Everything a leader needs: settings, groups, kids, this (or another) week's points.
create or replace function public.hp_admin_get(p_code text, p_pin text, p_week date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date;
  r jsonb;
  c public.hp_config%rowtype;
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  v_week := coalesce(date_trunc('week', p_week)::date, public.hp__week(v_code));
  select * into c from public.hp_config where code = v_code;
  return jsonb_build_object(
    'ok', true, 'enabled', c.enabled, 'max_default', c.max_default,
    'week_start', v_week, 'this_week', public.hp__week(v_code), 'max', public.hp__max(v_code, v_week),
    'week_max_set', exists (select 1 from public.hp_week_max where code = v_code and week_start = v_week),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'house', g.house, 'name', g.name, 'sort', g.sort,
        'students', coalesce((
          select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'points', e.points) order by s.sort, s.name)
          from public.hp_students s
          left join public.hp_entries e on e.student_id = s.id and e.week_start = v_week
          where s.group_id = g.id and s.active), '[]'::jsonb))
        order by g.house, g.sort, g.name)
      from public.hp_groups g where g.code = v_code), '[]'::jsonb));
end $$;

-- Add or update a group and its kids.
-- p_group = {"id": null|uuid, "house": "turtles", "name": "Group 3", "sort": 3,
--            "students": [{"id": null|uuid, "name": "Maya R."}, ...]}
-- Kids left out of the list are hidden (their past points stay in the totals).
create or replace function public.hp_admin_save_group(p_code text, p_pin text, p_group jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_id   uuid := nullif(p_group->>'id', '')::uuid;
  v_name text := public.hp__clean(p_group->>'name');
  v_house text := lower(trim(coalesce(p_group->>'house', '')));
  v_keep uuid[] := '{}';
  v_sid uuid;
  v_sname text;
  i int := 0;
  st jsonb;
  r jsonb;
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if v_name = '' or v_house not in ('phoenixes','falcons','turtles','dolphins','lions') then
    return jsonb_build_object('ok', false, 'error', 'group_invalid');
  end if;
  if jsonb_typeof(coalesce(p_group->'students', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_group->'students', '[]'::jsonb)) > 60 then
    return jsonb_build_object('ok', false, 'error', 'group_invalid');
  end if;

  if v_id is null then
    if (select count(*) from public.hp_groups where code = v_code) >= 150 then
      return jsonb_build_object('ok', false, 'error', 'group_limit');
    end if;
    insert into public.hp_groups (code, house, name, sort)
    values (v_code, v_house, v_name, coalesce((p_group->>'sort')::int, 0)) returning id into v_id;
  else
    update public.hp_groups set house = v_house, name = v_name, sort = coalesce((p_group->>'sort')::int, sort)
    where id = v_id and code = v_code;
    if not found then return jsonb_build_object('ok', false, 'error', 'group_not_found'); end if;
  end if;

  for st in select * from jsonb_array_elements(coalesce(p_group->'students', '[]'::jsonb)) loop
    i := i + 1;
    v_sname := public.hp__clean(st->>'name');
    continue when v_sname = '';
    v_sid := nullif(st->>'id', '')::uuid;
    if v_sid is not null then
      update public.hp_students set name = v_sname, sort = i, active = true where id = v_sid and group_id = v_id;
      if not found then v_sid := null; end if;
    end if;
    if v_sid is null then
      insert into public.hp_students (group_id, name, sort) values (v_id, v_sname, i) returning id into v_sid;
    end if;
    v_keep := v_keep || v_sid;
  end loop;
  update public.hp_students set active = false where group_id = v_id and not (id = any(v_keep));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.hp_admin_delete_group(p_code text, p_pin text, p_group uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.hp__pin_ok(p_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  delete from public.hp_groups where id = p_group and code = upper(trim(p_code));
  return jsonb_build_object('ok', true);
end $$;

-- Max points a kid can enter. p_scope = 'week' (this week only) or 'always'.
create or replace function public.hp_admin_set_max(p_code text, p_pin text, p_max int, p_scope text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  v_week date := public.hp__week(v_code);
  r jsonb;
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if p_max is null or p_max < 1 or p_max > 999 then return jsonb_build_object('ok', false, 'error', 'max_invalid'); end if;
  if p_scope = 'week' then
    insert into public.hp_week_max (code, week_start, max_points) values (v_code, v_week, p_max)
    on conflict (code, week_start) do update set max_points = excluded.max_points;
  else
    update public.hp_config set max_default = p_max, updated_at = now() where code = v_code;
    delete from public.hp_week_max where code = v_code and week_start = v_week;
  end if;
  return jsonb_build_object('ok', true, 'max', public.hp__max(v_code, v_week));
end $$;

-- Let a kid enter again this week (removes this week's entry).
create or replace function public.hp_admin_reopen(p_code text, p_pin text, p_student uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  r jsonb;
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  delete from public.hp_entries e using public.hp_students s, public.hp_groups g
  where e.student_id = p_student and s.id = e.student_id and g.id = s.group_id and g.code = v_code
    and e.week_start = public.hp__week(v_code);
  return jsonb_build_object('ok', true);
end $$;

-- Turn House Points on or off for the school.
create or replace function public.hp_admin_set_enabled(p_code text, p_pin text, p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.hp__pin_ok(p_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  update public.hp_config set enabled = coalesce(p_enabled, true), updated_at = now() where code = upper(trim(p_code));
  return jsonb_build_object('ok', true);
end $$;

-- End of year: 'points' clears every week's points; 'everything' also removes all groups and names.
create or replace function public.hp_admin_reset(p_code text, p_pin text, p_what text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  r jsonb;
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if p_what = 'everything' then
    delete from public.hp_groups where code = v_code;            -- kids and points go with them
    delete from public.hp_week_max where code = v_code;
  elsif p_what = 'points' then
    delete from public.hp_entries e using public.hp_students s, public.hp_groups g
    where s.id = e.student_id and g.id = s.group_id and g.code = v_code;
    delete from public.hp_students s using public.hp_groups g where g.id = s.group_id and g.code = v_code and not s.active;
  else
    return jsonb_build_object('ok', false, 'error', 'reset_invalid');
  end if;
  return jsonb_build_object('ok', true);
end $$;


-- ---------------------------------------------------------------------
-- Permissions: only these functions, for the browser.
-- ---------------------------------------------------------------------
revoke execute on function public.hp_get_houses(text)                         from public;
revoke execute on function public.hp_get_group(text, uuid)                    from public;
revoke execute on function public.hp_submit(text, uuid, uuid, int)            from public;
revoke execute on function public.hp_totals(text)                             from public;
revoke execute on function public.hp_admin_get(text, text, date)              from public;
revoke execute on function public.hp_admin_save_group(text, text, jsonb)      from public;
revoke execute on function public.hp_admin_delete_group(text, text, uuid)     from public;
revoke execute on function public.hp_admin_set_max(text, text, int, text)     from public;
revoke execute on function public.hp_admin_reopen(text, text, uuid)           from public;
revoke execute on function public.hp_admin_set_enabled(text, text, boolean)   from public;
revoke execute on function public.hp_admin_reset(text, text, text)            from public;

grant execute on function public.hp_get_houses(text)                          to anon, authenticated;
grant execute on function public.hp_get_group(text, uuid)                     to anon, authenticated;
grant execute on function public.hp_submit(text, uuid, uuid, int)             to anon, authenticated;
grant execute on function public.hp_totals(text)                              to anon, authenticated;
grant execute on function public.hp_admin_get(text, text, date)               to anon, authenticated;
grant execute on function public.hp_admin_save_group(text, text, jsonb)       to anon, authenticated;
grant execute on function public.hp_admin_delete_group(text, text, uuid)      to anon, authenticated;
grant execute on function public.hp_admin_set_max(text, text, int, text)      to anon, authenticated;
grant execute on function public.hp_admin_reopen(text, text, uuid)            to anon, authenticated;
grant execute on function public.hp_admin_set_enabled(text, text, boolean)    to anon, authenticated;
grant execute on function public.hp_admin_reset(text, text, text)             to anon, authenticated;
