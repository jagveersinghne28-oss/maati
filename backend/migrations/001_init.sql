-- Maati schema. The API connects as the table owner (bypasses RLS); RLS is enabled with
-- NO public policies so the browser-side publishable key can never read or write these tables.
create extension if not exists pgcrypto;

create table if not exists categories (
  id serial primary key,
  slug text unique not null,
  name text not null,
  italic text,
  tagline text,
  description text,
  price_note text,
  cover_image int,
  sort int default 0
);

create table if not exists glazes (
  id serial primary key,
  slug text unique not null,
  name text not null,
  swatch text,
  description text,
  sort int default 0
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category_id int references categories(id),
  glaze_id int references glazes(id),
  short_description text,
  description text,
  spec_line text,
  capacity text,
  badge text,
  batch text,
  price int not null check (price > 0),
  mrp int not null check (mrp >= price),
  images int[] not null default '{}',
  highlights text[] not null default '{}',
  stock int not null default 0 check (stock >= 0),
  rating numeric(2,1) default 0,
  review_count int default 0,
  is_featured boolean default false,
  is_active boolean default true,
  sort int default 0,
  created_at timestamptz default now()
);
create index if not exists products_category_idx on products(category_id) where is_active;
create index if not exists products_glaze_idx on products(glaze_id) where is_active;
create index if not exists products_name_trgm on products using gin (to_tsvector('simple', name || ' ' || coalesce(short_description,'')));

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid,
  author text not null,
  rating int not null check (rating between 1 and 5),
  title text,
  body text,
  created_at timestamptz default now()
);
create index if not exists reviews_product_idx on reviews(product_id, created_at desc);

create table if not exists profiles (
  id uuid primary key,                 -- = auth.users.id
  full_name text,
  phone text,
  early_access boolean default true,
  created_at timestamptz default now()
);

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  label text default 'Home',
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pincode text not null,
  is_default boolean default false,
  created_at timestamptz default now()
);
create index if not exists addresses_user_idx on addresses(user_id);

create table if not exists wishlist_items (
  user_id uuid not null,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, product_id)
);

create table if not exists promo_codes (
  code text primary key,
  description text,
  kind text not null check (kind in ('percent','flat')),
  value int not null check (value > 0),
  min_subtotal int default 0,
  max_discount int,
  expires_at timestamptz,
  usage_limit int,
  used_count int default 0,
  is_active boolean default true
);

create sequence if not exists order_number_seq start 85043;

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  user_id uuid,
  email text not null,
  phone text not null,
  status text not null default 'pending' check (status in ('pending','confirmed','packed','shipped','delivered','cancelled')),
  payment_method text not null check (payment_method in ('upi','card','netbanking','emi','cod')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','cod_pending','refunded')),
  subtotal int not null,
  discount int not null default 0,
  shipping int not null default 0,
  total int not null,
  promo_code text,
  shipping_address jsonb not null,
  notes text,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  created_at timestamptz default now(),
  paid_at timestamptz
);
create index if not exists orders_user_idx on orders(user_id, created_at desc);
create index if not exists orders_email_idx on orders(lower(email));

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id),
  name text not null,
  slug text,
  image int,
  variant text,
  unit_price int not null,
  qty int not null check (qty > 0)
);
create index if not exists order_items_order_idx on order_items(order_id);

create table if not exists order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz default now()
);

create table if not exists newsletter_subscribers (
  email text primary key,
  source text,
  created_at timestamptz default now()
);

create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  topic text,
  message text not null,
  created_at timestamptz default now()
);

create table if not exists workshops (
  id serial primary key,
  slug text unique not null,
  title text not null,
  summary text,
  description text,
  duration_minutes int not null,
  price int not null,
  max_seats int not null default 8,
  image int,
  level text,
  is_active boolean default true
);

create table if not exists workshop_sessions (
  id uuid primary key default gen_random_uuid(),
  workshop_id int not null references workshops(id) on delete cascade,
  starts_at timestamptz not null,
  seats_left int not null check (seats_left >= 0)
);
create index if not exists workshop_sessions_idx on workshop_sessions(workshop_id, starts_at);

create table if not exists workshop_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_number text unique not null,
  session_id uuid not null references workshop_sessions(id),
  user_id uuid,
  name text not null,
  email text not null,
  phone text not null,
  seats int not null check (seats between 1 and 8),
  total int not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  razorpay_order_id text unique,
  razorpay_payment_id text,
  created_at timestamptz default now()
);

-- Row level security: enabled everywhere, no policies => anon/authenticated keys have no direct access.
do $$ declare t text; begin
  for t in select unnest(array['categories','glazes','products','reviews','profiles','addresses','wishlist_items','promo_codes',
    'orders','order_items','order_events','newsletter_subscribers','contact_messages','workshops','workshop_sessions','workshop_bookings'])
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
