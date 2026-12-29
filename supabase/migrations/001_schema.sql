-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Profiles table (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid references auth.users not null primary key,
  full_name text not null,
  student_id text,
  email text not null,
  role text not null default 'student' check (role in ('student', 'vendor', 'admin')),
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Outlets
create table if not exists public.outlets (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  location text,
  image_url text,
  banner_url text,
  opening_time time,
  closing_time time,
  slot_interval_minutes integer not null default 15,
  max_orders_per_slot integer not null default 20,
  preparation_capacity integer not null default 60,
  pickup_grace_minutes integer not null default 15,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.outlets enable row level security;

-- Menu categories
create table if not exists public.menu_categories (
  id uuid default gen_random_uuid() primary key,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.menu_categories enable row level security;

-- Menu items
create table if not exists public.menu_items (
  id uuid default gen_random_uuid() primary key,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  category_id uuid references public.menu_categories(id) on delete set null,
  name text not null,
  description text,
  price integer not null default 0, -- stored in paise (INR minor units)
  image_url text,
  preparation_minutes integer not null default 15,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.menu_items enable row level security;

-- Pickup slots
create table if not exists public.pickup_slots (
  id uuid default gen_random_uuid() primary key,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  max_orders integer not null default 20,
  reserved_orders integer not null default 0,
  status text not null default 'available' check (status in ('available', 'nearly_full', 'full', 'past')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pickup_slots enable row level security;

-- Orders
create table if not exists public.orders (
  id uuid default gen_random_uuid() primary key,
  order_number text not null unique,
  student_id uuid not null references public.profiles(id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  pickup_slot_id uuid references public.pickup_slots(id) on delete set null,
  subtotal integer not null default 0, -- paise
  total_amount integer not null default 0, -- paise
  payment_method text not null default 'PAY_AT_PICKUP' check (payment_method in ('ONLINE', 'PAY_AT_PICKUP')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'REFUND_PENDING')),
  order_status text not null default 'PLACED' check (order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'UNCOLLECTED')),
  scheduled_pickup_at timestamptz,
  preparation_start_at timestamptz,
  accepted_at timestamptz,
  ready_at timestamptz,
  collected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

-- Order items
create table if not exists public.order_items (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name_snapshot text not null,
  unit_price_snapshot integer not null default 0, -- paise
  quantity integer not null default 1,
  preparation_minutes_snapshot integer,
  total_price integer not null default 0, -- paise
  created_at timestamptz not null default now()
);

alter table public.order_items enable row level security;

-- Payments
create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'razorpay',
  provider_order_id text,
  provider_payment_id text,
  amount integer not null default 0, -- paise
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

-- Pickup tokens (hashed only)
create table if not exists public.pickup_tokens (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.pickup_tokens enable row level security;

-- Notifications
create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

-- Feedback
create table if not exists public.feedback (
  id uuid default gen_random_uuid() primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text,
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

-- Indexes
create index if not exists idx_orders_student_id on public.orders(student_id);
create index if not exists idx_orders_outlet_id on public.orders(outlet_id);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_menu_items_outlet_id on public.menu_items(outlet_id);
create index if not exists idx_pickup_slots_outlet_id on public.pickup_slots(outlet_id);
create index if not exists idx_notifications_user_id on public.notifications(user_id);

-- RLS Policies

-- Profiles: users can read their own profile
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
  for select using (auth.uid() = id);

-- Outlets: public read of active outlets
drop policy if exists outlets_public_read on public.outlets;
create policy outlets_public_read on public.outlets
  for select using (is_active = true);

-- Menu categories: public read
drop policy if exists menu_categories_public_read on public.menu_categories;
create policy menu_categories_public_read on public.menu_categories
  for select using (true);

-- Menu items: public read of available items
drop policy if exists menu_items_public_read on public.menu_items;
create policy menu_items_public_read on public.menu_items
  for select using (is_available = true);

-- Pickup slots: public read
drop policy if exists pickup_slots_public_read on public.pickup_slots;
create policy pickup_slots_public_read on public.pickup_slots
  for select using (true);

-- Orders: students read their own orders
drop policy if exists orders_student_select on public.orders;
create policy orders_student_select on public.orders
  for select using (auth.uid() = student_id);

-- Order items: readable via order access
drop policy if exists order_items_student_select on public.order_items;
create policy order_items_student_select on public.order_items
  for select using (
    exists (select 1 from public.orders where orders.id = order_items.order_id and orders.student_id = auth.uid())
  );

-- Notifications: users read their own
drop policy if exists notifications_self_select on public.notifications;
create policy notifications_self_select on public.notifications
  for select using (auth.uid() = user_id);

-- Feedback: students read their own
drop policy if exists feedback_student_select on public.feedback;
create policy feedback_student_select on public.feedback
  for select using (auth.uid() = student_id);
