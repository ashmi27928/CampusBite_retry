-- Vendors are staff of one outlet; an outlet can have several vendors.
alter table public.profiles add column if not exists outlet_id uuid references public.outlets(id) on delete set null;

-- place_order relies on this to reserve a slot atomically.
create unique index if not exists idx_pickup_slots_outlet_start on public.pickup_slots(outlet_id, slot_start);

-- Every auth user gets a profile. Role is never read from sign-up metadata: users control it.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, student_id)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    nullif(new.raw_user_meta_data ->> 'student_id', '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before the trigger existed.
insert into public.profiles (id, email, full_name, student_id)
select id, coalesce(email, ''),
       coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(email, ''), '@', 1)),
       nullif(raw_user_meta_data ->> 'student_id', '')
from auth.users
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active)
$$;

-- Outlet the current user is a vendor of, or null.
create or replace function public.my_outlet_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select outlet_id from public.profiles where id = auth.uid() and role = 'vendor' and is_active
$$;

-- Bookable slots on a campus-local date. The previous day is included so that
-- outlets open past midnight keep their after-midnight slots.
create or replace function public.available_slots(p_outlet_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz, remaining integer)
language sql stable security definer set search_path = '' as $$
  select s.slot_start, s.slot_end, o.max_orders_per_slot - coalesce(ps.reserved_orders, 0)
  from public.outlets o
  cross join (values (p_date - 1), (p_date)) as d(day)
  cross join lateral (
    select nullif(o.slot_interval_minutes, 0) * interval '1 minute' as step,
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
    and g.local_start::date = p_date
    and s.slot_start > now()
    and p_date <= (now() at time zone 'Asia/Kolkata')::date + 6
  order by s.slot_start
$$;

-- p_items: [{"menu_item_id": uuid, "quantity": int}]. Prices always come from the menu;
-- p_expected_total only guards against charging more than the student was shown.
create or replace function public.place_order(
  p_outlet_id uuid, p_slot_start timestamptz, p_items jsonb, p_expected_total integer
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_order_id uuid;
  v_slot_id uuid;
  v_slot record;
  v_total integer;
  v_prep integer;
  v_matched integer;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_active) then
    raise exception 'Please log in to place an order';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as i(quantity integer)
    where i.quantity is null or i.quantity not between 1 and 50
  ) then
    raise exception 'Quantity must be between 1 and 50';
  end if;

  -- Items cook in parallel, so an order takes as long as its slowest item.
  select count(*), sum(m.price * i.quantity), max(m.preparation_minutes)
  into v_matched, v_total, v_prep
  from jsonb_to_recordset(p_items) as i(menu_item_id uuid, quantity integer)
  join public.menu_items m on m.id = i.menu_item_id and m.outlet_id = p_outlet_id and m.is_available;

  if v_matched <> jsonb_array_length(p_items) then
    raise exception 'Some items are no longer available. Please update your cart.';
  end if;
  if v_total is distinct from p_expected_total then
    raise exception 'Menu prices have changed. Please clear your cart and add the items again.';
  end if;

  select * into v_slot
  from public.available_slots(p_outlet_id, (p_slot_start at time zone 'Asia/Kolkata')::date) a
  where a.slot_start = p_slot_start and a.remaining > 0;
  if not found then
    raise exception 'That pickup slot is no longer available. Please choose another.';
  end if;
  if p_slot_start < now() + v_prep * interval '1 minute' then
    raise exception 'This order needs % minutes to prepare. Please choose a later slot.', v_prep;
  end if;

  -- The conditional upsert is what stops two students taking the last place.
  insert into public.pickup_slots as ps (outlet_id, slot_start, slot_end, max_orders, reserved_orders)
  select o.id, v_slot.slot_start, v_slot.slot_end, o.max_orders_per_slot, 1
  from public.outlets o where o.id = p_outlet_id
  on conflict (outlet_id, slot_start) do update
    set reserved_orders = ps.reserved_orders + 1, max_orders = excluded.max_orders, updated_at = now()
    where ps.reserved_orders < excluded.max_orders
  returning ps.id into v_slot_id;
  if v_slot_id is null then
    raise exception 'That pickup slot just filled up. Please choose another.';
  end if;

  insert into public.orders (
    order_number, student_id, outlet_id, pickup_slot_id, subtotal, total_amount,
    scheduled_pickup_at, preparation_start_at
  ) values (
    'CB-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8)),
    auth.uid(), p_outlet_id, v_slot_id, v_total, v_total,
    p_slot_start, p_slot_start - v_prep * interval '1 minute'
  ) returning id into v_order_id;

  insert into public.order_items (
    order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity,
    preparation_minutes_snapshot, total_price
  )
  select v_order_id, m.id, m.name, m.price, i.quantity, m.preparation_minutes, m.price * i.quantity
  from jsonb_to_recordset(p_items) as i(menu_item_id uuid, quantity integer)
  join public.menu_items m on m.id = i.menu_item_id;

  return v_order_id;
end $$;

-- The only way an order changes status: students may cancel before acceptance,
-- vendors move their own outlet's orders along.
create or replace function public.update_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  v_allowed boolean;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or (o.student_id is distinct from auth.uid()
                   and o.outlet_id is distinct from public.my_outlet_id()) then
    raise exception 'Order not found';
  end if;

  v_allowed := case
    when p_status = 'CANCELLED' then o.student_id = auth.uid() and o.order_status = 'PLACED'
    else o.outlet_id is not distinct from public.my_outlet_id() and (o.order_status, p_status) in (
      ('PLACED', 'ACCEPTED'), ('PLACED', 'REJECTED'), ('ACCEPTED', 'PREPARING'),
      ('PREPARING', 'READY'), ('READY', 'COLLECTED'), ('READY', 'UNCOLLECTED'))
  end;
  if v_allowed is not true then
    raise exception 'Order cannot go from % to %', o.order_status, p_status;
  end if;

  update public.orders set
    order_status = p_status,
    accepted_at = case when p_status = 'ACCEPTED' then now() else accepted_at end,
    ready_at = case when p_status = 'READY' then now() else ready_at end,
    collected_at = case when p_status = 'COLLECTED' then now() else collected_at end,
    payment_status = case when p_status = 'COLLECTED' and payment_method = 'PAY_AT_PICKUP'
                          then 'PAID' else payment_status end,
    updated_at = now()
  where id = p_order_id;

  if p_status in ('CANCELLED', 'REJECTED') then
    update public.pickup_slots
    set reserved_orders = greatest(reserved_orders - 1, 0), updated_at = now()
    where id = o.pickup_slot_id;
  end if;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.place_order(uuid, timestamptz, jsonb, integer) from public, anon;
revoke execute on function public.update_order_status(uuid, text) from public, anon;
grant execute on function public.place_order(uuid, timestamptz, jsonb, integer) to authenticated;
grant execute on function public.update_order_status(uuid, text) to authenticated;
grant execute on function public.available_slots(uuid, date) to anon, authenticated;
-- RLS policies call these as the querying user, signed in or not.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.my_outlet_id() to anon, authenticated;
