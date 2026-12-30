-- Reject reasons, limited dishes, allergens, photos, closed days, outlet settings and feedback.

alter table public.orders add column if not exists reject_reason text;
alter table public.menu_items add column if not exists daily_limit integer; -- portions per pickup day, null for no limit
alter table public.menu_items add column if not exists allergens text[] not null default '{}';
alter table public.outlets add column if not exists closed_weekdays smallint[] not null default '{}'; -- 0 is Sunday
alter table public.outlets add column if not exists closed_dates date[] not null default '{}';
create index if not exists idx_order_items_menu_item on public.order_items(menu_item_id);

do $$
declare
  c record;
begin
  for c in select * from (values
    ('orders', 'orders_reject_reason_check', $c$reject_reason in ('sold_out', 'busy', 'closing', 'other')$c$),
    ('menu_items', 'menu_items_daily_limit_check', 'daily_limit between 1 and 1000'),
    ('menu_items', 'menu_items_allergens_check', $c$allergens <@ array['gluten', 'milk', 'egg', 'nuts', 'peanuts', 'soy', 'fish', 'shellfish']$c$),
    ('menu_items', 'menu_items_text_check', 'char_length(name) between 1 and 120 and char_length(description) <= 300'),
    -- Only our own pictures: a link to another site could track everyone who opens the menu
    ('menu_items', 'menu_items_image_check', $c$image_url ~ ('^' || outlet_id || '/[a-z0-9-]+\.jpg$')$c$),
    ('outlets', 'outlets_image_check', $c$image_url ~ ('^' || id || '/[a-z0-9-]+\.jpg$') or image_url ~ '^/food/[a-z0-9-]+\.webp$'$c$),
    ('outlets', 'outlets_weekdays_check', 'closed_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]')
  ) as v(tbl, name, rule) loop
    if not exists (select 1 from pg_constraint where conname = c.name) then
      execute format('alter table public.%I add constraint %I check (%s)', c.tbl, c.name, c.rule);
    end if;
  end loop;
end $$;

-- Photos. The app makes them small first; the size limit keeps one outlet from filling the free storage quickly.
do $$ begin
  if to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', true, 512000, array['image/jpeg'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  drop policy if exists photos_vendor_all on storage.objects;
  create policy photos_vendor_all on storage.objects for all to authenticated
    using (bucket_id = 'photos' and split_part(name, '/', 1) = (select public.my_outlet_id())::text)
    with check (bucket_id = 'photos' and split_part(name, '/', 1) = (select public.my_outlet_id())::text);
end $$;

-- As in 006, without the days an outlet is closed. A night that runs past midnight belongs to the day it started.
create or replace function public.available_slots(p_outlet_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz, remaining integer)
language sql stable security definer set search_path = '' as $$
  select s.slot_start, s.slot_end, o.max_orders_per_slot - coalesce(ps.reserved_orders, 0)
  from public.outlets o
  cross join (values (p_date - 1), (p_date)) as d(day)
  cross join lateral (
    -- Without the check, '-infinity' would generate slots forever
    select case when isfinite(p_date) then nullif(o.slot_interval_minutes, 0) * interval '1 minute' end as step,
           d.day + o.opening_time as opens,
           d.day + o.closing_time
             + case when o.closing_time <= o.opening_time then interval '1 day' else interval '0' end as closes
  ) h
  cross join lateral generate_series(h.opens, h.closes - h.step, h.step) as g(local_start)
  cross join lateral (
    select g.local_start at time zone 'Asia/Kolkata' as slot_start,
           (g.local_start + h.step) at time zone 'Asia/Kolkata' as slot_end
  ) s
  left join public.pickup_slots ps on ps.outlet_id = o.id and ps.slot_start = s.slot_start
  where o.id = p_outlet_id
    and o.is_active
    and not o.is_paused
    and extract(dow from d.day)::smallint <> all (o.closed_weekdays)
    and d.day <> all (o.closed_dates)
    and g.local_start::date = p_date
    and s.slot_start > now()
    and p_date <= (now() at time zone 'Asia/Kolkata')::date + 6
  order by s.slot_start
$$;

-- Portions already ordered for a day. Cancelled, rejected and expired orders give theirs back by not counting.
create or replace function public.portions_ordered(p_item uuid, p_day date)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(i.quantity), 0)::integer
  from public.order_items i join public.orders o on o.id = i.order_id
  where i.menu_item_id = p_item
    and o.scheduled_pickup_at >= p_day::timestamp at time zone 'Asia/Kolkata'
    and o.scheduled_pickup_at < (p_day + 1)::timestamp at time zone 'Asia/Kolkata'
    and o.order_status not in ('CANCELLED', 'REJECTED', 'EXPIRED')
$$;
revoke execute on function public.portions_ordered(uuid, date) from public, anon, authenticated;

create or replace function public.check_daily_limits()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  d record;
  v_left integer;
begin
  for d in
    select m.id, m.name, m.daily_limit, (o.scheduled_pickup_at at time zone 'Asia/Kolkata')::date as day, sum(a.quantity) as quantity
    from added a
    join public.orders o on o.id = a.order_id
    join public.menu_items m on m.id = a.menu_item_id
    where m.daily_limit is not null
    group by m.id, 4 order by m.id
  loop
    -- Two students buying the last plate take turns here, and the count below sees the first one's order
    perform pg_advisory_xact_lock(hashtextextended(d.id || ' ' || d.day, 0));
    v_left := d.daily_limit - (public.portions_ordered(d.id, d.day) - d.quantity);
    if v_left <= 0 then
      raise exception '% is sold out for that day. Remove it, or choose another day.', d.name;
    elsif d.quantity > v_left then
      raise exception 'Only % left of % for that day. Order fewer, or choose another day.', v_left, d.name;
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.check_daily_limits() from public, anon, authenticated;
drop trigger if exists check_daily_limits on public.order_items;
create trigger check_daily_limits after insert on public.order_items
  referencing new table as added for each statement execute function public.check_daily_limits();

-- What is left today of each limited dish, for the menu.
create or replace function public.left_today(p_outlet_id uuid)
returns table (menu_item_id uuid, portions integer)
language sql stable security definer set search_path = '' as $$
  select m.id, greatest(m.daily_limit - public.portions_ordered(m.id, (now() at time zone 'Asia/Kolkata')::date), 0)
  from public.menu_items m where m.outlet_id = p_outlet_id and m.daily_limit is not null
$$;
revoke execute on function public.left_today(uuid) from public;
grant execute on function public.left_today(uuid) to anon, authenticated;

create or replace function public.reject_order(p_order_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_reason is null then
    raise exception 'Choose a reason';
  end if;
  perform public.update_order_status(p_order_id, 'REJECTED'); -- checks who is asking
  update public.orders set reject_reason = p_reason where id = p_order_id;
end $$;
revoke execute on function public.reject_order(uuid, text) from public, anon;
grant execute on function public.reject_order(uuid, text) to authenticated;

create or replace function public.update_my_outlet(
  p_description text, p_opening time, p_closing time, p_capacity integer,
  p_closed_weekdays smallint[], p_closed_dates date[], p_image_url text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_opening is null or p_closing is null or p_capacity is null then
    raise exception 'Fill in the opening hours and orders per pickup time';
  end if;
  if char_length(p_description) > 200 then
    raise exception 'Keep the description under 200 characters';
  end if;
  if cardinality(p_closed_dates) > 100 then
    raise exception 'Too many closed dates';
  end if;
  update public.outlets set
    description = nullif(btrim(p_description), ''),
    opening_time = p_opening,
    closing_time = p_closing,
    max_orders_per_slot = p_capacity,
    closed_weekdays = coalesce(p_closed_weekdays, '{}'),
    closed_dates = array(select distinct d from unnest(p_closed_dates) d where d >= v_today - 1 order by d),
    image_url = p_image_url,
    updated_at = now()
  where id = public.my_outlet_id();
  if not found then
    raise exception 'You are not a vendor at any outlet';
  end if;
end $$;
revoke execute on function public.update_my_outlet(text, time, time, integer, smallint[], date[], text) from public, anon;
grant execute on function public.update_my_outlet(text, time, time, integer, smallint[], date[], text) to authenticated;

-- What students said about the vendor's own outlet, without names or order numbers.
create or replace function public.my_outlet_feedback()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_outlet uuid := public.my_outlet_id();
begin
  if v_outlet is null then
    raise exception 'You are not a vendor at any outlet';
  end if;
  return (select jsonb_build_object(
    'ratings', count(f.rating),
    'average', round(avg(f.rating), 1),
    'answers', count(f.on_time),
    'on_time', count(*) filter (where f.on_time),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('rating', c.rating, 'on_time', c.on_time, 'text', c.comment) order by c.created_at desc)
      from (select * from public.feedback where outlet_id = v_outlet and comment is not null order by created_at desc limit 50) c), '[]'))
    from public.feedback f where f.outlet_id = v_outlet);
end $$;
revoke execute on function public.my_outlet_feedback() from public, anon;
grant execute on function public.my_outlet_feedback() to authenticated;
