-- Supabase schema for Footwear Archive storefront
-- Run this in your Supabase project SQL editor (Settings > SQL Editor).
-- Enable Realtime / Replication as needed for your use case.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.shoes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text not null,
  category text not null check (category in ('Sneakers','Runners','Boots','Luxury','Archive')),
  price integer not null check (price >= 0),
  image_url text,
  badge text check (badge in ('GRAIL','LIMITED','ARCHIVE','NEW DROP')),
  sizes jsonb not null default '[]'::jsonb,
  sku text unique,
  release_year integer,
  materials jsonb not null default '[]'::jsonb,
  fit_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_ref text unique not null,
  customer_name text not null,
  customer_email text not null,
  shipping_address jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  total numeric not null default 0,
  status text not null default 'pending' check (status in ('pending','paid','fulfilled','cancelled','refunded')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_shoes_brand on public.shoes (brand);
create index if not exists idx_shoes_category on public.shoes (category);
create index if not exists idx_shoes_badge on public.shoes (badge);
create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.shoes enable row level security;
alter table public.orders enable row level security;

-- Shoes: public read, anon/authed insert (demo admin)
create policy if not exists shoes_public_read
  on public.shoes for select
  to public
  using (true);

create policy if not exists shoes_anon_insert
  on public.shoes for insert
  to anon, authenticated
  with check (true);

-- Orders: public read, anon/authed insert (demo admin)
create policy if not exists orders_public_read
  on public.orders for select
  to public
  using (true);

create policy if not exists orders_anon_insert
  on public.orders for insert
  to anon, authenticated
  with check (true);

-- ---------------------------------------------------------------------------
-- Storage: shoe-images bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('shoe-images', 'shoe-images', true)
on conflict (id) do nothing;

-- Storage policies: public read, authenticated/anon insert
create policy if not exists shoe_images_public_read
  on storage.objects for select
  to public
  using (bucket_id = 'shoe-images');

create policy if not exists shoe_images_anon_insert
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'shoe-images');
