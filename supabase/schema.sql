-- Vuelve: esquema de base de datos (Supabase / Postgres)
-- Todo el acceso pasa por el servidor (API de Next.js) con la llave de servicio.
-- RLS activado sin políticas públicas: nadie lee ni escribe directo desde el navegador.

create extension if not exists pgcrypto;

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  info text default '',
  tables int not null default 12,
  color text not null default '#3d5a4c',
  offer text not null default 'Entrada gratis',
  coupon_days int not null default 14,
  google_review_url text default '',
  templates jsonb not null default '{}'::jsonb,
  pin_staff text,   -- hash; lo crea el dueño la primera vez
  pin_owner text,   -- hash
  created_at timestamptz not null default now()
);

create table if not exists menu_items (
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  id text not null,
  sort int not null default 0,
  data jsonb not null,
  primary key (restaurant_id, id)
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  code text not null,
  name text not null,
  phone text not null,
  birthday date,
  consent boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  visits int not null default 1,
  points int not null default 0,
  spent int not null default 0,
  last_at timestamptz not null default now(),
  unique (restaurant_id, code)
);
create index if not exists customers_phone on customers(restaurant_id, phone);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_no int not null,
  items jsonb not null,
  note text default '',
  total int not null default 0,
  status text not null default 'nuevo', -- nuevo | cocinando | listo | entregado
  customer_code text,
  created_at timestamptz not null default now(),
  times jsonb not null default '{}'::jsonb
);
create index if not exists orders_active on orders(restaurant_id, created_at desc);

create table if not exists table_state (
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_no int not null,
  calling_at timestamptz,
  bill_at timestamptz,
  bill_total int,
  primary key (restaurant_id, table_no)
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_no int,
  customer_code text,
  stars int not null check (stars between 1 and 5),
  text text default '',
  created_at timestamptz not null default now()
);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  q text not null,
  answer text default '',
  matched int not null default 0,
  unsure boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists questions_recent on questions(restaurant_id, created_at desc);

create table if not exists scans (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_no int not null,
  created_at timestamptz not null default now()
);
create index if not exists scans_recent on scans(restaurant_id, created_at desc);

alter table restaurants enable row level security;
alter table menu_items enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table table_state enable row level security;
alter table reviews enable row level security;
alter table questions enable row level security;
alter table scans enable row level security;
