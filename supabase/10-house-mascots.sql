-- =====================================================================
-- Dismissal Magic · House Points: houses, colors and mascots
-- Run this in the Supabase SQL Editor AFTER 08-house-points.sql.
-- Safe to run more than once.
--
--   Each school can now have up to 8 houses, rename them, pick their colors,
--   and choose a mascot drawing or upload a small picture.
--   The houses are kept in hp_config.houses as a list like
--   [{"id":"phoenixes","name":"Phoenixes","color":"#F2793A","mascot":"phoenix","img":""}, ...]
--   An empty list means the five starting houses.
-- =====================================================================

alter table public.hp_config add column if not exists houses jsonb;

-- Allow the 3 extra house slots.
alter table public.hp_groups drop constraint if exists hp_groups_house_check;
alter table public.hp_groups add constraint hp_groups_house_check
  check (house in ('phoenixes','falcons','turtles','dolphins','lions','house6','house7','house8'));

-- Houses for any page that shows them (kid pages, dashboard, hallway screen).
-- Only names, colors and mascots: no student names.
create or replace function public.hp_get_house_setup(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return jsonb_build_object('ok', true,
    'houses', (select houses from public.hp_config where code = upper(trim(p_code))));
end $$;

-- Save the houses (school PIN). Checks the shape and keeps pictures small.
create or replace function public.hp_admin_save_houses(p_code text, p_pin text, p_houses jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(p_code));
  r jsonb;
  h jsonb;
  v_ids text[] := '{}';
begin
  r := public.hp__pin_ok(v_code, p_pin);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if jsonb_typeof(p_houses) <> 'array' or jsonb_array_length(p_houses) not between 1 and 8
     or octet_length(p_houses::text) > 450000 then
    return jsonb_build_object('ok', false, 'error', 'houses_invalid');
  end if;
  for h in select * from jsonb_array_elements(p_houses) loop
    if jsonb_typeof(h) <> 'object'
       or coalesce(h->>'id', '') not in ('phoenixes','falcons','turtles','dolphins','lions','house6','house7','house8')
       or (h->>'id') = any(v_ids)
       or length(coalesce(h->>'name', '')) not between 1 and 24
       or coalesce(h->>'color', '') !~ '^#[0-9A-Fa-f]{6}$'
       or length(coalesce(h->>'mascot', '')) > 20
       or (coalesce(h->>'img', '') <> '' and (h->>'img') !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
       or length(coalesce(h->>'img', '')) > 60000 then
      return jsonb_build_object('ok', false, 'error', 'houses_invalid');
    end if;
    v_ids := v_ids || (h->>'id');
  end loop;
  update public.hp_config set houses = p_houses, updated_at = now() where code = v_code;
  return jsonb_build_object('ok', true);
end $$;

-- Same as in 08, but with the 3 extra house slots.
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
      from unnest(array['phoenixes','falcons','turtles','dolphins','lions','house6','house7','house8']) as h(h)) x));
end $$;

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
  if v_name = '' or v_house not in ('phoenixes','falcons','turtles','dolphins','lions','house6','house7','house8') then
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

revoke execute on function public.hp_get_house_setup(text)                   from public;
revoke execute on function public.hp_admin_save_houses(text, text, jsonb)    from public;
grant execute on function public.hp_get_house_setup(text)                    to anon, authenticated;
grant execute on function public.hp_admin_save_houses(text, text, jsonb)     to anon, authenticated;
