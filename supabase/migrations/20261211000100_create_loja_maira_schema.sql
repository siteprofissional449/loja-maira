-- Loja Maíra - Estrutura completa do banco de dados
-- Gerado em 2026-12-11
-- Esta migration cria somente o esquema solicitado; não altera o frontend.

begin;

create extension if not exists pgcrypto;

-- Atualiza o campo updated_at em atualizações normais.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Perfis vinculados aos usuários autenticados.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Verifica se o usuário autenticado é administrador.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Impede que usuários comuns alterem a própria role.
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Apenas administradores podem alterar funções de usuário';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change
before update on public.profiles
for each row execute function public.prevent_profile_role_change();

-- Cria automaticamente um perfil sempre como customer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'customer'
  )
  on conflict (id) do update
    set full_name = excluded.full_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 2. Categorias.
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists categories_published_idx
  on public.categories(is_published);
create index if not exists categories_sort_idx
  on public.categories(sort_order);

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- 3. Produtos.
create table if not exists public.products (
  id bigint generated always as identity primary key,
  category_id bigint not null references public.categories(id) on delete restrict,
  name text not null,
  slug text unique,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  image_url text,
  is_published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx
  on public.products(category_id);
create index if not exists products_published_idx
  on public.products(is_published);
create index if not exists products_featured_idx
  on public.products(featured);
create index if not exists products_category_published_idx
  on public.products(category_id, is_published);

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- 4. Estoque de produtos.
create table if not exists public.product_stock (
  product_id bigint primary key references public.products(id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists product_stock_low_quantity_idx
  on public.product_stock(quantity);

drop trigger if exists product_stock_set_updated_at on public.product_stock;
create trigger product_stock_set_updated_at
before update on public.product_stock
for each row execute function public.set_updated_at();

-- 5. Clientes.
create table if not exists public.customers (
  id bigint generated always as identity primary key,
  user_id uuid unique references auth.users(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  document text,
  postal_code text,
  state text,
  city text,
  neighborhood text,
  address text,
  address_number text,
  complement text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_user_idx on public.customers(user_id);
create index if not exists customers_email_idx on public.customers(email);
create index if not exists customers_phone_idx on public.customers(phone);

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

-- 6. Pedidos.
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  order_number text unique,
  customer_id bigint references public.customers(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'canceled')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  source text not null default 'whatsapp' check (source in ('loja', 'whatsapp')),
  subtotal numeric(10, 2) not null default 0 check (subtotal >= 0),
  shipping_total numeric(10, 2) not null default 0 check (shipping_total >= 0),
  discount_total numeric(10, 2) not null default 0 check (discount_total >= 0),
  total numeric(10, 2) not null check (total >= 0),
  customer_name text,
  customer_email text,
  customer_phone text,
  shipping_address jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_customer_idx on public.orders(customer_id);
create index if not exists orders_user_idx on public.orders(user_id);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_created_idx on public.orders(created_at desc);
create index if not exists orders_number_idx on public.orders(order_number);

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- 7. Itens dos pedidos.
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  product_category text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  line_total numeric(10, 2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_items_product_idx on public.order_items(product_id);

-- RLS em todas as tabelas.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_stock enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Remover políticas existentes garante uma migration idempotente.
drop policy if exists "Profiles: users read own profile" on public.profiles;
drop policy if exists "Profiles: admins manage profiles" on public.profiles;
drop policy if exists "Categories: public reads published categories" on public.categories;
drop policy if exists "Categories: admins manage categories" on public.categories;
drop policy if exists "Products: public reads published products" on public.products;
drop policy if exists "Products: admins manage products" on public.products;
drop policy if exists "Stock: admins manage stock" on public.product_stock;
drop policy if exists "Customers: users read own record" on public.customers;
drop policy if exists "Customers: users create own record" on public.customers;
drop policy if exists "Customers: users update own record" on public.customers;
drop policy if exists "Customers: admins delete customer records" on public.customers;
drop policy if exists "Customers: admins manage customers" on public.customers;
drop policy if exists "Orders: users read own orders" on public.orders;
drop policy if exists "Orders: admins manage orders" on public.orders;
drop policy if exists "Order items: users read own order items" on public.order_items;
drop policy if exists "Order items: admins manage order items" on public.order_items;

-- Perfis: dados privados. Usuários podem ler o próprio perfil.
create policy "Profiles: users read own profile"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

create policy "Profiles: admins manage profiles"
on public.profiles for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Categorias: somente publicadas são públicas.
create policy "Categories: public reads published categories"
on public.categories for select to anon, authenticated
using (is_published = true);

create policy "Categories: admins manage categories"
on public.categories for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Produtos: somente publicados são públicos.
create policy "Products: public reads published products"
on public.products for select to anon, authenticated
using (is_published = true);

create policy "Products: admins manage products"
on public.products for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Estoque: acesso administrativo exclusivo.
create policy "Stock: admins manage stock"
on public.product_stock for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Clientes: somente o próprio usuário ou administrador.
create policy "Customers: users read own record"
on public.customers for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Customers: users create own record"
on public.customers for insert to authenticated
with check (user_id = auth.uid());

create policy "Customers: users update own record"
on public.customers for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Customers: admins manage customers"
on public.customers for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Pedidos: somente o próprio usuário ou administrador.
create policy "Orders: users read own orders"
on public.orders for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Orders: admins manage orders"
on public.orders for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Itens: leitura vinculada ao pedido do usuário ou administrativo.
create policy "Order items: users read own order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1
    from public.orders
    where orders.id = order_items.order_id
      and (orders.user_id = auth.uid() or public.is_admin())
  )
);

create policy "Order items: admins manage order items"
on public.order_items for all to authenticated
using (public.is_admin())
with check (public.is_admin());

commit;
