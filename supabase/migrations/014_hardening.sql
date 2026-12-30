-- Supabase gives these to everyone by default. Nomu never uses them, and access rules don't cover TRUNCATE.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Leaving and coming back must not clear a block, uncollected orders or the hourly limit.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
  v_last timestamptz;
begin
  -- The same lock place_order takes, so an order cannot slip in halfway
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception 'Please log in first';
  end if;
  if p.role = 'admin' then
    raise exception 'Admins can’t delete their account here. Ask another admin to remove your admin role first.';
  end if;
  if not p.is_active then
    raise exception 'Your account is blocked, so you can’t delete it here. Open Help and ask us to delete it.';
  end if;
  if exists (select 1 from public.orders where student_id = p.id
             and order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY')) then
    raise exception 'You have an open order. Collect or cancel it first.';
  end if;
  select max(scheduled_pickup_at) into v_last from public.orders
  where student_id = p.id and order_status = 'UNCOLLECTED' and not no_show_forgiven
    and scheduled_pickup_at > now() - interval '30 days';
  if v_last is not null then
    raise exception 'You have an uncollected order. You can delete your account on %. If you can’t wait, open Help.',
      to_char((v_last + interval '30 days') at time zone 'Asia/Kolkata' + interval '1 day', 'FMDD FMMonth');
  end if;
  if exists (select 1 from public.orders where student_id = p.id and created_at > now() - interval '1 hour') then
    raise exception 'You ordered less than an hour ago. Try again in an hour.';
  end if;
  delete from public.profiles where id = p.id;
  delete from auth.users where id = p.id;
end $$;

-- Three of these stop a student from ordering anywhere, so an outlet can't mark one before its 15 minutes are over.
create or replace function public.check_uncollected()
returns trigger language plpgsql set search_path = '' as $$
begin
  if now() < new.scheduled_pickup_at + interval '15 minutes' then
    raise exception 'Wait until 15 minutes after the pickup time before marking it as not collected.';
  end if;
  return new;
end $$;
revoke execute on function public.check_uncollected() from public, anon, authenticated;
drop trigger if exists check_uncollected on public.orders;
create trigger check_uncollected before update of order_status on public.orders
  for each row when (new.order_status = 'UNCOLLECTED' and old.order_status <> 'UNCOLLECTED')
  execute function public.check_uncollected();

-- As in 011, plus: an order that is over no longer answers for a cart that is sent again, which hid the new order.
create or replace function public.place_order(
  p_outlet_id uuid, p_slot_start timestamptz, p_items jsonb, p_expected_total integer, p_request_id uuid, p_note text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  -- Cut first: cleaning a huge text would keep the database busy
  v_note text := nullif(btrim(regexp_replace(left(p_note, 1000), '[[:space:][:cntrl:]]+', ' ', 'g')), '');
  v_id uuid;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and not is_active) then
    raise exception 'Your account can’t place orders right now. Open Help to ask why.';
  end if;
  if char_length(v_note) > 140 then
    raise exception 'Keep your note under 140 characters';
  end if;
  update public.orders set request_id = null
  where student_id = auth.uid() and request_id = p_request_id and order_status in ('COLLECTED', 'UNCOLLECTED');
  v_id := public.place_order(p_outlet_id, p_slot_start, p_items, p_expected_total, p_request_id);
  -- A repeat of the same order may carry a new note, but not once the kitchen has read the old one
  update public.orders set note = v_note where id = v_id and order_status = 'PLACED' and note is distinct from v_note;
  return v_id;
end $$;

-- As in 013, but cuts the text before searching it.
create or replace function public.report_crash(p_page text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  -- Ids and emails could say who it was or which order they had open
  v_hide constant text := '[0-9a-f]{8}-[0-9a-f-]{27}|[^\s/@]+@[^\s/@]+';
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found or (select count(*) from public.crash_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    return;
  end if;
  insert into public.crash_reports (user_id, page, error) values (auth.uid(),
    left(regexp_replace(split_part(left(coalesce(p_page, ''), 500), '?', 1), v_hide, '…', 'gi'), 200),
    left(regexp_replace(left(coalesce(p_error, ''), 1000), v_hide, '…', 'gi'), 500));
end $$;

-- As in 012, plus: one order can't take a limited dish from everyone else.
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
    if d.quantity > 5 then
      raise exception '% is limited each day, so one order can have up to 5.', d.name;
    end if;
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

-- As in 012, but a new rating waits a day and for 5 students. Otherwise an outlet could tell whose it is.
create or replace function public.my_outlet_feedback()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_outlet uuid := public.my_outlet_id();
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if v_outlet is null then
    raise exception 'You are not a vendor at any outlet';
  end if;
  if (select count(distinct student_id) from public.feedback where outlet_id = v_outlet and created_at < v_today) < 5 then
    return '{"ratings": 0, "average": null, "answers": 0, "on_time": 0, "comments": []}';
  end if;
  return (select jsonb_build_object(
    'ratings', count(f.rating),
    'average', round(avg(f.rating), 1),
    'answers', count(f.on_time),
    'on_time', count(*) filter (where f.on_time),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('rating', c.rating, 'on_time', c.on_time, 'text', c.comment) order by c.created_at desc)
      from (select * from public.feedback where outlet_id = v_outlet and comment is not null and created_at < v_today order by created_at desc limit 50) c), '[]'))
    from public.feedback f where f.outlet_id = v_outlet and f.created_at < v_today);
end $$;

-- As in 010, but a blocked vendor's phone gets nothing.
create or replace function public.notify_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_pickup timestamp := new.scheduled_pickup_at at time zone 'Asia/Kolkata';
  v_message jsonb := case new.order_status
    when 'PLACED' then jsonb_build_object(
      'title', 'New order for ' || to_char(v_pickup, 'FMHH12:MI am'),
      'body', to_char(v_pickup, 'FMDy FMDD Mon') || ', ' || new.order_number, 'url', '/vendor')
    when 'READY' then jsonb_build_object(
      'title', 'Your food is ready', 'body', 'Show your QR code at the counter.', 'url', '/student/orders/' || new.id)
    when 'REJECTED' then jsonb_build_object(
      'title', 'The outlet can’t make your order', 'body', 'You don’t need to pay.', 'url', '/student/orders/' || new.id)
  end;
  v_to jsonb;
begin
  if v_message is null or (tg_op = 'UPDATE' and new.order_status = old.order_status) then
    return new;
  end if;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)))
  into v_to
  from public.push_subscriptions s
  join public.profiles p on p.id = s.user_id
  where case when new.order_status = 'PLACED'
    then p.role = 'vendor' and p.outlet_id = new.outlet_id and p.is_active
    else p.id = new.student_id end;
  if v_to is not null then
    perform net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'notify_url'),
      headers := jsonb_build_object('content-type', 'application/json',
        'x-notify-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret')),
      body := jsonb_build_object('to', v_to, 'message', v_message || jsonb_build_object('tag', new.id)));
  end if;
  return new;
exception when others then
  raise warning 'Notification not sent: %', sqlerrm; -- an order must never fail because of a notification
  return new;
end $$;

-- Every visitor downloads these, so one outlet must not be able to make them huge.
do $$
declare
  c record;
begin
  for c in select * from (values
    ('outlets', 'outlets_weekdays_count', 'cardinality(closed_weekdays) <= 7'),
    ('menu_items', 'menu_items_allergens_count', 'cardinality(allergens) <= 8')
  ) as v(tbl, name, rule) loop
    if not exists (select 1 from pg_constraint where conname = c.name) then
      execute format('alter table public.%I add constraint %I check (%s)', c.tbl, c.name, c.rule);
    end if;
  end loop;
end $$;

create or replace function public.limit_menu()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  execute format('select count(*) from public.%I where outlet_id = $1', tg_table_name) into v_count using new.outlet_id;
  if v_count >= tg_argv[0]::integer then
    raise exception 'A menu can have up to % %. Delete some first.', tg_argv[0], tg_argv[1];
  end if;
  return new;
end $$;
revoke execute on function public.limit_menu() from public, anon, authenticated;
drop trigger if exists limit_menu on public.menu_items;
create trigger limit_menu before insert on public.menu_items
  for each row execute function public.limit_menu('400', 'items');
drop trigger if exists limit_menu on public.menu_categories;
create trigger limit_menu before insert on public.menu_categories
  for each row execute function public.limit_menu('100', 'sections');

-- Deleting an item and adding it again is a way to change its price, so both are written down. Setup scripts are not.
drop trigger if exists keep_history_new on public.menu_items;
create trigger keep_history_new after insert on public.menu_items
  for each row when (auth.uid() is not null) execute function public.keep_history('price');
drop trigger if exists keep_history_gone on public.menu_items;
create trigger keep_history_gone after delete on public.menu_items
  for each row when (auth.uid() is not null) execute function public.keep_history('price');
