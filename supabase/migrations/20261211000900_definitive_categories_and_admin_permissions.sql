-- Correção definitiva das categorias e permissões administrativas.
-- Mantém RLS ativo e concede acesso somente aos papéis permitidos.

begin;

-- Recria a função de administrador antes das políticas para garantir a segurança baseada em perfil.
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

alter table public.categories enable row level security;
alter table public.products enable row level security;

grant usage on schema public to anon, authenticated;
grant usage, select on sequence public.categories_id_seq to authenticated;
grant usage, select on sequence public.products_id_seq to authenticated;

-- Público consulta somente categorias publicadas; autenticados podem consultar o cadastro completo pelas políticas RLS.
revoke all on table public.categories from anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert, update, delete on table public.categories to authenticated;

-- Necessário para o painel cadastrar e publicar produtos.
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

drop policy if exists "Categories: public reads published categories" on public.categories;
drop policy if exists "Categories: admins manage categories" on public.categories;
create policy "Categories: public reads published categories"
on public.categories for select to anon, authenticated
using (is_published = true);

create policy "Categories: admins manage categories"
on public.categories for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Products: public reads published products" on public.products;
drop policy if exists "Products: admins manage products" on public.products;
create policy "Products: public reads published products"
on public.products for select to anon, authenticated
using (is_published = true);

create policy "Products: admins manage products"
on public.products for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Garante que categorias existentes sejam restauradas sem apagar outras.
insert into public.categories (name, slug, sort_order, is_published)
values
  ('Vestidos', 'vestidos', 1, true),
  ('Blusas', 'blusas', 2, true),
  ('Conjuntos', 'conjuntos', 3, true),
  ('Acessórios', 'acessorios', 4, true),
  ('Colares', 'colares', 5, true),
  ('Brincos', 'brincos', 6, true),
  ('Anéis', 'aneis', 7, true),
  ('Pulseiras', 'pulseiras', 8, true),
  ('Roupas', 'roupas', 9, true)
on conflict (slug) do update
set
  name = excluded.name,
  sort_order = excluded.sort_order,
  is_published = true;

grant select on table public.profiles to authenticated;

alter table public.profiles disable trigger profiles_prevent_role_change;
insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', 'Administrador'),
  'admin'
from auth.users u
where lower(u.email) = lower('guerrarogerio9@gmail.com')
on conflict (id) do update
set role = 'admin';
alter table public.profiles enable trigger profiles_prevent_role_change;

commit;

-- Validações no SQL Editor:
-- select grantee, privilege_type
-- from information_schema.role_table_grants
-- where table_schema = 'public' and table_name = 'categories'
-- order by grantee, privilege_type;
-- select id, name, slug, is_published from public.categories order by sort_order;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
end;
$$;

commit;

-- Validações no SQL Editor:
-- select grantee, privilege_type
-- from information_schema.role_table_grants
-- where table_schema = 'public' and table_name = 'categories'
-- order by grantee, privilege_type;
-- select id, name, slug, is_published from public.categories order by sort_order;
