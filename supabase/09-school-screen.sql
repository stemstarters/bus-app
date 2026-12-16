-- =====================================================================
-- School screen (hallway TV) for Dismissal Magic.
-- Leaders choose what the TV shows in the School Dashboard ("School screen"
-- tab, school code + PIN). The TV page /CODE/screen only reads it.
-- Run once in the Dismissal Magic Supabase project (after 00 or 08).
-- Safe to run again.
-- =====================================================================

create table if not exists public.sc_config (
  code       text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.sc_config enable row level security;
revoke all on public.sc_config from public, anon, authenticated;

-- What the TV shows. Anyone with the school code can read it (it's on a hallway TV).
create or replace function public.sc_get_screen(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_code text := upper(trim(p_code));
begin
  if public.bus_get_school(v_code) is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true,
    'data', coalesce((select data from public.sc_config where code = v_code), '{}'::jsonb));
end $$;

-- Same, for the Dashboard tab (checks the PIN so a wrong PIN signs the leader out).
create or replace function public.sc_admin_get(p_code text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code)); r jsonb;
begin
  r := public.bus_check_pin(v_code, p_pin)::jsonb;
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  return jsonb_build_object('ok', true,
    'data', coalesce((select data from public.sc_config where code = v_code), '{}'::jsonb));
end $$;

-- Save the leader's choices. The app sends the whole settings object.
create or replace function public.sc_admin_save(p_code text, p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code)); r jsonb;
begin
  r := public.bus_check_pin(v_code, p_pin)::jsonb;
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 20000 then
    return jsonb_build_object('ok', false, 'error', 'screen_invalid');
  end if;
  insert into public.sc_config (code, data, updated_at) values (v_code, p_data, now())
    on conflict (code) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('ok', true, 'data', p_data);
end $$;

revoke execute on function public.sc_get_screen(text)              from public;
revoke execute on function public.sc_admin_get(text, text)         from public;
revoke execute on function public.sc_admin_save(text, text, jsonb) from public;
grant  execute on function public.sc_get_screen(text)              to anon, authenticated;
grant  execute on function public.sc_admin_get(text, text)         to anon, authenticated;
grant  execute on function public.sc_admin_save(text, text, jsonb) to anon, authenticated;
