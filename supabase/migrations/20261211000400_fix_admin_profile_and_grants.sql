-- Corrige privilégios e garante o perfil administrativo da Loja Maíra.
-- Executar no SQL Editor com acesso de proprietário do projeto.

begin;

-- Privilégios exigidos pelo PostgREST além das políticas RLS.
grant usage on schema public to anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant select on table public.products to anon, authenticated;
grant select on table public.profiles to authenticated;

grant insert, update, delete on table public.categories to authenticated;
grant insert, update, delete on table public.products to authenticated;
grant insert, update, delete on table public.product_stock to authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_items to authenticated;

grant usage, select on sequence
  public.categories_id_seq,
  public.products_id_seq,
  public.customers_id_seq,
  public.orders_id_seq,
  public.order_items_id_seq
  to authenticated;

-- Primeiro configura o administrador por e-mail.
alter table public.profiles disable trigger profiles_prevent_role_change;

insert into public.profiles (id, full_name, role)
select
  id,
  coalesce(raw_user_meta_data->>'full_name', 'Administrador'),
  'admin'
from auth.users
where email = 'guerrarogerio9@gmail.com'
on conflict (id) do update
set role = 'admin';

alter table public.profiles enable trigger profiles_prevent_role_change;

commit;

-- Executar também esta consulta para validar:
-- select u.email, p.full_name, p.role
-- from auth.users u
-- left join public.profiles p on p.id = u.id
-- where u.email = 'guerrarogerio9@gmail.com';
