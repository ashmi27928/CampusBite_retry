-- Vendors who have not signed in yet. Also the only way in for non-college emails.
create table if not exists public.vendor_invites (
  email text primary key check (email = lower(email)),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.vendor_invites enable row level security;
grant select, insert, update, delete on public.vendor_invites to authenticated;
drop policy if exists vendor_invites_admin_all on public.vendor_invites;
create policy vendor_invites_admin_all on public.vendor_invites
  for all using (public.is_admin()) with check (public.is_admin());

-- Only college accounts and invited vendors can sign up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_outlet_id uuid;
begin
  delete from public.vendor_invites where email = v_email returning outlet_id into v_outlet_id;
  if v_outlet_id is null and v_email not like '%@srmap.edu.in' then
    raise exception 'Sign in with your college account';
  end if;

  insert into public.profiles (id, email, full_name, student_id, role, outlet_id)
  values (
    new.id,
    v_email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(v_email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'student_id', ''),
    case when v_outlet_id is null then 'student' else 'vendor' end,
    v_outlet_id
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Two upcoming orders per student, so nobody can fill the slots with unpaid orders.
-- Past pickups do not count: a vendor forgetting to close an order must not lock a student out.
create or replace function public.limit_upcoming_orders()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Serialises one student's orders, so parallel requests cannot both pass the count
  perform 1 from public.profiles where id = new.student_id for update;
  if (select count(*) from public.orders
      where student_id = new.student_id and scheduled_pickup_at > now()
        and order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY')) >= 2 then
    raise exception 'You already have 2 upcoming orders. Collect or cancel one first.';
  end if;
  return new;
end $$;
drop trigger if exists limit_upcoming_orders on public.orders;
create trigger limit_upcoming_orders before insert on public.orders
  for each row execute function public.limit_upcoming_orders();

-- Orders the outlet never accepted expire once their pickup time passes.
create or replace function public.expire_orders()
returns void language sql security definer set search_path = '' as $$
  update public.orders set order_status = 'EXPIRED', updated_at = now()
  where order_status = 'PLACED' and scheduled_pickup_at < now()
$$;
revoke execute on function public.limit_upcoming_orders() from public, anon, authenticated;
revoke execute on function public.expire_orders() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('expire-orders', '*/5 * * * *', 'select public.expire_orders()');
  end if;
end $$;

-- Unique, so a crafted request cannot repeat one item thousands of times in an order
create unique index if not exists idx_order_items_order_item on public.order_items(order_id, menu_item_id);
create index if not exists idx_orders_outlet_created on public.orders(outlet_id, created_at desc);

-- Same rules as before; "(select ...)" makes Postgres evaluate the user once per query, not per row.
drop policy if exists orders_student_select on public.orders;
create policy orders_student_select on public.orders
  for select using (student_id = (select auth.uid()));
drop policy if exists orders_vendor_select on public.orders;
create policy orders_vendor_select on public.orders
  for select using (outlet_id = (select public.my_outlet_id()));
