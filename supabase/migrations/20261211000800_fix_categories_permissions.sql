-- Garante categorias e permissões administrativas de cadastro.

begin;

grant usage on schema public to anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert, update, delete on table public.categories to authenticated;

drop policy if exists "Categories: public reads published categories" on public.categories;
drop policy if exists "Categories: admins manage categories" on public.categories;

create policy "Categories: public reads published categories"
on public.categories for select to anon, authenticated
using (is_published = true);

create policy "Categories: admins manage categories"
on public.categories for all to authenticated
using (public.is_admin())
with check (public.is_admin());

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
  set name = excluded.name,
      sort_order = excluded.sort_order,
      is_published = true;

commit;
