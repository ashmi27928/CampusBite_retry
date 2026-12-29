-- The first pickup time each outlet can offer today or tomorrow, for the outlet list.
-- Counts the quickest item, so checkout can still ask for a later time.
create or replace function public.first_slots()
returns table (outlet_id uuid, slot_start timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, first.slot_start
  from public.outlets o
  cross join lateral (
    -- Null without items on sale, which leaves the outlet out below
    select min(coalesce(m.preparation_minutes, 0)) * interval '1 minute' as prep
    from public.menu_items m where m.outlet_id = o.id and m.is_available
  ) quickest
  cross join lateral (
    select a.slot_start
    from generate_series(0, 1) as d(day)
    cross join lateral public.available_slots(o.id, (now() at time zone 'Asia/Kolkata')::date + d.day) a
    where a.remaining > 0 and a.slot_start >= now() + quickest.prep
    order by a.slot_start
    limit 1
  ) first
  where o.is_active
$$;
revoke execute on function public.first_slots() from public;
grant execute on function public.first_slots() to anon, authenticated;
