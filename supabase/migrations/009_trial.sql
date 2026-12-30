-- "Was it ready on time?", asked once after an order is collected.
alter table public.feedback add column if not exists on_time boolean;
alter table public.feedback alter column rating drop not null;
create unique index if not exists idx_feedback_order on public.feedback(order_id);
do $$ begin
  alter table public.feedback add constraint feedback_comment_check check (char_length(comment) <= 500);
exception when duplicate_object then null;
end $$;
grant select on public.feedback to authenticated; -- the policy in 001 limits this to your own

create or replace function public.answer_on_time(p_order_id uuid, p_on_time boolean, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_order_id and student_id = auth.uid();
  if not found then
    raise exception 'Order not found';
  end if;
  if o.order_status <> 'COLLECTED' then
    raise exception 'You can answer after you collect the order';
  end if;
  if p_on_time is null then
    raise exception 'Choose Yes or No';
  end if;
  if char_length(p_comment) > 500 then
    raise exception 'Keep your comment under 500 characters';
  end if;
  insert into public.feedback (order_id, student_id, outlet_id, on_time, comment)
  values (o.id, o.student_id, o.outlet_id, p_on_time, nullif(btrim(p_comment), ''))
  on conflict (order_id) do nothing;
  if not found then
    raise exception 'You have already answered for this order';
  end if;
end $$;
revoke execute on function public.answer_on_time(uuid, boolean, text) from public, anon;
grant execute on function public.answer_on_time(uuid, boolean, text) to authenticated;

-- Totals for the last 14 pickup days, for each outlet with orders. No names or emails.
create or replace function public.trial_results()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the results';
  end if;
  return coalesce((
    with recent as (
      select o.outlet_id, o.order_status as status, l.pickup::date as day, to_char(l.pickup, 'HH24:MI') as pickup_time,
             l.pickup, f.on_time, f.comment
      from public.orders o
      cross join lateral (select o.scheduled_pickup_at at time zone 'Asia/Kolkata' as pickup) l
      left join public.feedback f on f.order_id = o.id
      where l.pickup::date between v_today - 13 and v_today
    )
    select jsonb_agg(jsonb_build_object(
      'id', x.id,
      'name', x.name,
      'orders', (select count(*) from recent r where r.outlet_id = x.id),
      'statuses', (select jsonb_object_agg(s.status, s.n) from (
        select r.status, count(*) as n from recent r where r.outlet_id = x.id group by r.status) s),
      'days', (select jsonb_agg(jsonb_build_object('day', d.day::date, 'orders',
          (select count(*) from recent r where r.outlet_id = x.id and r.day = d.day::date)) order by d.day)
        from generate_series(v_today - 13, v_today, interval '1 day') as d(day)),
      'times', (select jsonb_agg(jsonb_build_object('time', t.pickup_time, 'orders', t.n) order by t.n desc, t.pickup_time) from (
        select r.pickup_time, count(*) as n from recent r where r.outlet_id = x.id
        group by r.pickup_time order by n desc, r.pickup_time limit 5) t),
      'answers', (select count(r.on_time) from recent r where r.outlet_id = x.id),
      'on_time', (select count(*) from recent r where r.outlet_id = x.id and r.on_time),
      'comments', coalesce((select jsonb_agg(jsonb_build_object('on_time', c.on_time, 'text', c.comment) order by c.pickup desc) from (
        select r.on_time, r.comment, r.pickup from recent r where r.outlet_id = x.id and r.comment is not null
        order by r.pickup desc limit 20) c), '[]')
    ) order by x.name)
    from public.outlets x where exists (select 1 from recent r where r.outlet_id = x.id)
  ), '[]');
end $$;
revoke execute on function public.trial_results() from public, anon;
grant execute on function public.trial_results() to authenticated;

-- Same rules as before; "(select ...)" makes Postgres evaluate the user once per query, not per row.
alter policy profiles_self_select on public.profiles using (id = (select auth.uid()));
alter policy profiles_admin_select on public.profiles using ((select public.is_admin()));
alter policy profiles_admin_update on public.profiles using ((select public.is_admin())) with check ((select public.is_admin()));
alter policy feedback_student_select on public.feedback using (student_id = (select auth.uid()));
alter policy notifications_self_select on public.notifications using (user_id = (select auth.uid()));
alter policy order_items_student_select on public.order_items using (
  exists (select 1 from public.orders where orders.id = order_items.order_id and orders.student_id = (select auth.uid()))
);
alter policy order_items_vendor_select on public.order_items using (
  exists (select 1 from public.orders where orders.id = order_items.order_id and orders.outlet_id = (select public.my_outlet_id()))
);
