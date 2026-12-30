-- Phone notifications: a new order for the outlet's vendors, and "ready" or "rejected" for the student.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists idx_push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_self_select on public.push_subscriptions;
create policy push_self_select on public.push_subscriptions for select using (user_id = (select auth.uid()));
drop policy if exists push_self_delete on public.push_subscriptions;
create policy push_self_delete on public.push_subscriptions for delete using (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, delete on public.push_subscriptions to service_role; -- the notify function removes phones that are gone
  end if;
end $$;

-- A function, because a shared phone has to move from the last person to this one.
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  -- Our server sends requests to this address, so only the browsers' own push services are allowed
  if char_length(p_endpoint) > 1000
    or p_endpoint !~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/[!-~]+$'
    or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$'
    or p_auth !~ '^[A-Za-z0-9_-]{16,40}$'
    or num_nulls(p_endpoint, p_p256dh, p_auth) > 0
  then
    raise exception 'This browser is not supported for notifications';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = excluded.created_at;
  delete from public.push_subscriptions
  where user_id = auth.uid() and endpoint not in (
    select endpoint from public.push_subscriptions where user_id = auth.uid() order by created_at desc limit 5
  );
end $$;
revoke execute on function public.save_push(text, text, text) from public, anon;
grant execute on function public.save_push(text, text, text) to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

-- Hands the message to the notify function. The address and password are in Vault, see docs/setup.md.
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
    then p.role = 'vendor' and p.outlet_id = new.outlet_id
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
revoke execute on function public.notify_order() from public, anon, authenticated;
drop trigger if exists orders_notify on public.orders;
create trigger orders_notify after insert or update of order_status on public.orders
  for each row execute function public.notify_order();

-- A menu can be read by whoever can see its outlet, so a hidden outlet hides its menu too.
drop policy if exists menu_items_public_read on public.menu_items;
create policy menu_items_public_read on public.menu_items
  for select using (exists (select 1 from public.outlets o where o.id = outlet_id));
drop policy if exists menu_categories_public_read on public.menu_categories;
create policy menu_categories_public_read on public.menu_categories
  for select using (exists (select 1 from public.outlets o where o.id = outlet_id));
