-- Set by vendors during a rush. Separate from is_active, so a vendor cannot reopen an outlet an admin closed.
alter table public.outlets add column if not exists is_paused boolean not null default false;

create or replace function public.set_outlet_paused(p_paused boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.outlets set is_paused = p_paused, updated_at = now() where id = public.my_outlet_id();
  if not found then
    raise exception 'You are not a vendor at any outlet';
  end if;
end $$;
revoke execute on function public.set_outlet_paused(boolean) from public, anon;
grant execute on function public.set_outlet_paused(boolean) to authenticated;

-- As in 002, but a paused outlet has no slots. place_order checks this too.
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
    and g.local_start::date = p_date
    and s.slot_start > now()
    and p_date <= (now() at time zone 'Asia/Kolkata')::date + 6
  order by s.slot_start
$$;

-- As in 002, but a vendor can still reject an order after accepting it, e.g. when the kitchen runs out.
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
      ('ACCEPTED', 'REJECTED'), ('PREPARING', 'READY'), ('PREPARING', 'REJECTED'),
      ('READY', 'COLLECTED'), ('READY', 'UNCOLLECTED'))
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

-- As in 005, but also closes orders the vendor forgot about, 12 hours after pickup.
create or replace function public.expire_orders()
returns void language sql security definer set search_path = '' as $$
  update public.orders set order_status = 'EXPIRED', updated_at = now()
  where (order_status = 'PLACED' and scheduled_pickup_at < now())
     or (order_status in ('ACCEPTED', 'PREPARING', 'READY') and scheduled_pickup_at < now() - interval '12 hours')
$$;
