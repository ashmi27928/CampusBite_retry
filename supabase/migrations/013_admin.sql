-- Admin tools: people, help inbox, history of changes, licence numbers and crash reports.

alter table public.outlets add column if not exists fssai_licence text;
do $$ begin
  alter table public.outlets add constraint outlets_fssai_check check (fssai_licence ~ '^[0-9]{14}$');
exception when duplicate_object then null;
end $$;

-- Who changed what. Written only by the triggers below. People are links, so a deleted account leaves no name behind.
create table if not exists public.admin_history (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid references public.profiles(id) on delete set null, -- empty for changes made in the database itself
  person_id uuid references public.profiles(id) on delete set null,
  outlet_id uuid references public.outlets(id) on delete set null,
  what text not null, -- the column that changed
  item text,
  before text,
  after text
);
create index if not exists idx_admin_history_actor on public.admin_history(actor_id);
create index if not exists idx_admin_history_person on public.admin_history(person_id);
create index if not exists idx_admin_history_outlet on public.admin_history(outlet_id);
alter table public.admin_history enable row level security;
revoke all on public.admin_history from anon, authenticated;

create or replace function public.keep_history()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}' end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}' end;
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  k text;
begin
  -- The arguments are the columns to watch
  foreach k in array tg_argv loop
    if v_old -> k is distinct from v_new -> k then
      insert into public.admin_history (actor_id, person_id, outlet_id, what, item, before, after) values (
        (select id from public.profiles where id = auth.uid()),
        case tg_table_name when 'profiles' then (v_row ->> 'id')::uuid end,
        case tg_table_name when 'outlets' then (v_row ->> 'id')::uuid else (v_row ->> 'outlet_id')::uuid end,
        tg_table_name || '.' || k,
        case tg_table_name when 'menu_items' then v_row ->> 'name' end,
        v_old ->> k, v_new ->> k);
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.keep_history() from public, anon, authenticated;

drop trigger if exists keep_history on public.profiles;
create trigger keep_history after update on public.profiles
  for each row execute function public.keep_history('role', 'outlet_id', 'is_active');
drop trigger if exists keep_history_new on public.profiles;
create trigger keep_history_new after insert on public.profiles
  for each row when (new.role <> 'student') execute function public.keep_history('role');
drop trigger if exists keep_history on public.outlets;
create trigger keep_history after update on public.outlets
  for each row execute function public.keep_history('name', 'is_active', 'opening_time', 'closing_time', 'max_orders_per_slot', 'closed_weekdays', 'closed_dates', 'fssai_licence');
drop trigger if exists keep_history_new on public.outlets;
create trigger keep_history_new after insert on public.outlets
  for each row execute function public.keep_history('name');
drop trigger if exists keep_history on public.menu_items;
create trigger keep_history after update of price on public.menu_items
  for each row execute function public.keep_history('price');

create or replace function public.require_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do this';
  end if;
end $$;
revoke execute on function public.require_admin() from public, anon, authenticated;

create or replace function public.admin_changes(p_before bigint default null)
returns table (id bigint, created_at timestamptz, actor text, person text, outlet text, what text, item text, before text, after text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
    select h.id, h.created_at, a.email, p.email, o.name, h.what, h.item,
      -- An outlet is stored by its id. People read names
      case h.what when 'profiles.outlet_id' then (select x.name from public.outlets x where x.id::text = h.before) else h.before end,
      case h.what when 'profiles.outlet_id' then (select x.name from public.outlets x where x.id::text = h.after) else h.after end
    from public.admin_history h
    left join public.profiles a on a.id = h.actor_id
    left join public.profiles p on p.id = h.person_id
    left join public.outlets o on o.id = h.outlet_id
    where p_before is null or h.id < p_before
    order by h.id desc limit 50;
end $$;
revoke execute on function public.admin_changes(bigint) from public, anon;
grant execute on function public.admin_changes(bigint) to authenticated;

-- People by name or email. Without a search, blocked people and uncollected orders come first.
create or replace function public.find_people(p_search text default '')
returns table (id uuid, full_name text, email text, role text, outlet text, is_active boolean, created_at timestamptz, no_shows bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := lower(btrim(coalesce(p_search, '')));
begin
  perform public.require_admin();
  return query
    select p.id, p.full_name, p.email, p.role::text, o.name, p.is_active, p.created_at, n.count
    from public.profiles p
    left join public.outlets o on o.id = p.outlet_id
    cross join lateral (
      select count(*) from public.orders r
      where r.student_id = p.id and r.order_status = 'UNCOLLECTED' and not r.no_show_forgiven
        and r.scheduled_pickup_at > now() - interval '30 days'
    ) n
    where strpos(lower(p.full_name), v_search) > 0 or strpos(lower(p.email), v_search) > 0
    order by p.is_active, n.count desc, p.created_at desc limit 50;
end $$;
revoke execute on function public.find_people(text) from public, anon;
grant execute on function public.find_people(text) to authenticated;

create or replace function public.set_blocked(p_person uuid, p_blocked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.profiles set is_active = not p_blocked, updated_at = now() where id = p_person and role <> 'admin';
  if not found then
    raise exception 'Admins can’t be blocked. Remove their admin role first.';
  end if;
end $$;
revoke execute on function public.set_blocked(uuid, boolean) from public, anon;
grant execute on function public.set_blocked(uuid, boolean) to authenticated;

create or replace function public.forgive_no_shows(p_person uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform public.require_admin();
  update public.orders set no_show_forgiven = true
  where student_id = p_person and order_status = 'UNCOLLECTED' and not no_show_forgiven;
  get diagnostics v_count = row_count;
  if v_count > 0 then
    insert into public.admin_history (actor_id, person_id, what, before, after)
    values (auth.uid(), p_person, 'no_shows', v_count::text, '0');
  end if;
end $$;
revoke execute on function public.forgive_no_shows(uuid) from public, anon;
grant execute on function public.forgive_no_shows(uuid) to authenticated;

-- Everything still open, longest waiting first, then the last 50 solved ones.
create or replace function public.help_inbox()
returns table (id uuid, full_name text, email text, topic text, message text, reply text, created_at timestamptz,
  replied_at timestamptz, solved_at timestamptz, order_number text, order_outlet text, order_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
    select h.id, p.full_name, p.email, h.topic, h.message, h.reply, h.created_at, h.replied_at, h.solved_at,
      r.order_number::text, o.name, r.order_status::text
    from (
      (select * from public.help_requests x where x.solved_at is null)
      union all
      (select * from public.help_requests x where x.solved_at is not null order by x.solved_at desc limit 50)
    ) h
    join public.profiles p on p.id = h.user_id
    left join public.orders r on r.id = h.order_id
    left join public.outlets o on o.id = r.outlet_id
    order by h.solved_at desc nulls first, h.created_at;
end $$;
revoke execute on function public.help_inbox() from public, anon;
grant execute on function public.help_inbox() to authenticated;

create or replace function public.answer_help(p_id uuid, p_reply text, p_solved boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_reply text := nullif(btrim(p_reply), '');
  v_old public.help_requests;
  v_to jsonb;
begin
  perform public.require_admin();
  select * into v_old from public.help_requests where id = p_id for update;
  if not found then
    raise exception 'This message is gone. The person may have deleted their account.';
  end if;
  if char_length(v_reply) > 1000 then
    raise exception 'Keep the answer under 1,000 characters';
  end if;
  if p_solved and v_reply is null then
    raise exception 'Write an answer before you mark it as solved';
  end if;
  update public.help_requests set
    reply = v_reply,
    replied_at = case when v_reply is null then null when v_reply = v_old.reply then replied_at else now() end,
    solved_at = case when p_solved then coalesce(solved_at, now()) end
  where id = p_id;

  if v_reply is null or v_reply = v_old.reply then return; end if;
  begin -- a failed notification must not lose the answer
    select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)))
    into v_to from public.push_subscriptions s where s.user_id = v_old.user_id;
    if v_to is not null then
      perform net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'notify_url'),
        headers := jsonb_build_object('content-type', 'application/json',
          'x-notify-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret')),
        body := jsonb_build_object('to', v_to, 'message', jsonb_build_object(
          'title', 'Nomu answered your message', 'body', 'Open Help to read it.', 'url', '/help', 'tag', p_id)));
    end if;
  exception when others then
    raise warning 'Notification not sent: %', sqlerrm;
  end;
end $$;
revoke execute on function public.answer_help(uuid, text, boolean) from public, anon;
grant execute on function public.answer_help(uuid, text, boolean) to authenticated;

-- Crashes. user_id is only there to limit each person, and admins never see it.
create table if not exists public.crash_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  page text not null,
  error text not null
);
create index if not exists idx_crash_reports_user on public.crash_reports(user_id);
create index if not exists idx_crash_reports_created on public.crash_reports(created_at);
alter table public.crash_reports enable row level security;
revoke all on public.crash_reports from anon, authenticated;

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
    left(regexp_replace(split_part(coalesce(p_page, ''), '?', 1), v_hide, '…', 'gi'), 200),
    left(regexp_replace(coalesce(p_error, ''), v_hide, '…', 'gi'), 500));
end $$;
revoke execute on function public.report_crash(text, text) from public, anon;
grant execute on function public.report_crash(text, text) to authenticated;

create or replace function public.crash_list()
returns table (page text, error text, times bigint, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
    select c.page, c.error, count(*), max(c.created_at) from public.crash_reports c
    where c.created_at > now() - interval '30 days'
    group by c.page, c.error order by max(c.created_at) desc limit 50;
end $$;
revoke execute on function public.crash_list() from public, anon;
grant execute on function public.crash_list() to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('delete-old-crashes', '17 21 * * *', $c$delete from public.crash_reports where created_at < now() - interval '30 days'$c$);
  end if;
end $$;
