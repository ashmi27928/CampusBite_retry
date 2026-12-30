-- Profile, help, stars, a note to the kitchen, uncollected orders, and deleting an account.

-- The outlet calls out the first name. Both are cleared when the account is deleted.
alter table public.orders add column if not exists student_name text;
alter table public.orders add column if not exists note text;
alter table public.orders add column if not exists no_show_forgiven boolean not null default false; -- set by admins
do $$ begin
  alter table public.orders add constraint orders_note_check check (char_length(note) <= 140);
exception when duplicate_object then null;
end $$;

-- An outlet's totals stay right after a student leaves: the order is kept, without the person.
alter table public.orders alter column student_id drop not null;
alter table public.orders drop constraint if exists orders_student_id_fkey;
alter table public.orders add constraint orders_student_id_fkey
  foreign key (student_id) references public.profiles(id) on delete set null;

create or replace function public.forget_student()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set student_name = null, note = null where student_id = old.id;
  return old;
end $$;
revoke execute on function public.forget_student() from public, anon, authenticated;
drop trigger if exists forget_student on public.profiles;
create trigger forget_student before delete on public.profiles
  for each row execute function public.forget_student();

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
begin
  -- The same lock place_order takes, so an order cannot slip in halfway
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception 'Please log in first';
  end if;
  if p.role = 'admin' then
    raise exception 'Admins can’t delete their account here. Ask another admin to remove your admin role first.';
  end if;
  if exists (select 1 from public.orders where student_id = p.id
             and order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY')) then
    raise exception 'You have an open order. Collect or cancel it first.';
  end if;
  delete from public.profiles where id = p.id;
  delete from auth.users where id = p.id;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

create or replace function public.update_my_name(p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
begin
  if char_length(v_name) not between 1 and 60 then
    raise exception 'Enter a name of up to 60 characters';
  end if;
  update public.profiles set full_name = v_name, updated_at = now() where id = auth.uid();
end $$;
revoke execute on function public.update_my_name(text) from public, anon;
grant execute on function public.update_my_name(text) to authenticated;

-- As in 007, plus: 3 uncollected orders in 30 days stop new ones, and the order gets the student's first name.
create or replace function public.limit_upcoming_orders()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_third timestamptz;
begin
  -- Serialises one student's orders, so parallel requests cannot both pass the count
  select split_part(full_name, ' ', 1) into new.student_name from public.profiles where id = new.student_id for update;
  -- shortcut: deleting the account also clears this count, remember emails if people start doing that
  select scheduled_pickup_at into v_third from public.orders
  where student_id = new.student_id and order_status = 'UNCOLLECTED' and not no_show_forgiven
    and scheduled_pickup_at > now() - interval '30 days'
  order by scheduled_pickup_at desc offset 2 limit 1;
  if found then
    raise exception 'You didn’t collect 3 orders in 30 days. You can order again on %. If this is a mistake, open Help.',
      to_char((v_third + interval '30 days') at time zone 'Asia/Kolkata' + interval '1 day', 'FMDD FMMonth');
  end if;
  if (select count(*) from public.orders
      where student_id = new.student_id and scheduled_pickup_at > now()
        and order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY')) >= 2 then
    raise exception 'You already have 2 upcoming orders. Collect or cancel one first.';
  end if;
  if (select count(*) from public.orders
      where student_id = new.student_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You have placed 10 orders in the last hour. Try again later.';
  end if;
  return new;
end $$;

-- place_order with a note. Older open tabs still call the one without it.
create or replace function public.place_order(
  p_outlet_id uuid, p_slot_start timestamptz, p_items jsonb, p_expected_total integer, p_request_id uuid, p_note text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_note text := nullif(btrim(regexp_replace(p_note, '[[:space:][:cntrl:]]+', ' ', 'g')), '');
  v_id uuid;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and not is_active) then
    raise exception 'Your account can’t place orders right now. Open Help to ask why.';
  end if;
  if char_length(v_note) > 140 then
    raise exception 'Keep your note under 140 characters';
  end if;
  v_id := public.place_order(p_outlet_id, p_slot_start, p_items, p_expected_total, p_request_id);
  -- A repeat of the same order may carry a new note, but not once the kitchen has read the old one
  update public.orders set note = v_note where id = v_id and order_status = 'PLACED' and note is distinct from v_note;
  return v_id;
end $$;
revoke execute on function public.place_order(uuid, timestamptz, jsonb, integer, uuid, text) from public, anon;
grant execute on function public.place_order(uuid, timestamptz, jsonb, integer, uuid, text) to authenticated;

-- answer_on_time with stars.
create or replace function public.rate_order(p_order_id uuid, p_rating integer, p_on_time boolean, p_comment text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Choose 1 to 5 stars';
  end if;
  perform public.answer_on_time(p_order_id, p_on_time, p_comment);
  update public.feedback set rating = p_rating where order_id = p_order_id;
end $$;
revoke execute on function public.rate_order(uuid, integer, boolean, text) from public, anon;
grant execute on function public.rate_order(uuid, integer, boolean, text) to authenticated;

-- One voice per student, and nothing until 10 students have rated, so no single person decides it.
create or replace function public.outlet_ratings()
returns table (outlet_id uuid, rating numeric, students bigint)
language sql stable security definer set search_path = '' as $$
  select s.outlet_id, round(avg(s.rating), 1), count(*)
  from (select f.outlet_id, avg(f.rating) as rating from public.feedback f
        join public.outlets o on o.id = f.outlet_id and o.is_active
        where f.rating is not null group by f.outlet_id, f.student_id) s
  group by s.outlet_id having count(*) >= 10
$$;
revoke execute on function public.outlet_ratings() from public;
grant execute on function public.outlet_ratings() to anon, authenticated;

create table if not exists public.help_requests (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  topic text not null check (topic in ('order', 'food', 'account', 'app', 'data', 'other')),
  message text not null check (char_length(message) between 1 and 1000),
  reply text check (char_length(reply) <= 1000),
  replied_at timestamptz,
  solved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_help_requests_user on public.help_requests(user_id, created_at desc);
alter table public.help_requests enable row level security;
revoke all on public.help_requests from anon, authenticated;
grant select on public.help_requests to authenticated;
drop policy if exists help_requests_select on public.help_requests;
create policy help_requests_select on public.help_requests
  for select using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Blocked people can still ask why.
create or replace function public.ask_for_help(p_topic text, p_message text, p_order_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_message text := btrim(coalesce(p_message, ''));
begin
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception 'Please log in first';
  end if;
  if char_length(v_message) not between 1 and 1000 then
    raise exception 'Write a message of up to 1,000 characters';
  end if;
  if p_order_id is not null and not exists (select 1 from public.orders where id = p_order_id and student_id = auth.uid()) then
    raise exception 'Order not found';
  end if;
  if (select count(*) from public.help_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You have sent 5 messages today. We’ll answer those first.';
  end if;
  insert into public.help_requests (user_id, order_id, topic, message) values (auth.uid(), p_order_id, p_topic, v_message);
end $$;
revoke execute on function public.ask_for_help(text, text, uuid) from public, anon;
grant execute on function public.ask_for_help(text, text, uuid) to authenticated;
