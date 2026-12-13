begin;

grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.orders to authenticated;
grant usage, select on sequence public.orders_id_seq to authenticated;

grant select, delete on table public.customers to authenticated;

alter table public.orders enable row level security;
alter table public.customers enable row level security;

-- Garante que pedidos antigos sejam preservados quando o cliente for excluído.
alter table public.orders
drop constraint if exists orders_customer_id_fkey;

alter table public.orders
add constraint orders_customer_id_fkey
foreign key (customer_id)
references public.customers(id)
on delete set null;

drop policy if exists "Orders: users read own orders" on public.orders;
drop policy if exists "Orders: admins manage orders" on public.orders;

create policy "Orders: users read own orders"
on public.orders for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Orders: admins manage orders"
on public.orders for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Customers: admins delete customer records" on public.customers;
create policy "Customers: admins delete customer records"
on public.customers for delete to authenticated
using (public.is_admin());

commit;
