begin;

grant usage on schema public to anon, authenticated;

grant insert on table public.customers to anon, authenticated;
grant select, update on table public.customers to authenticated;
grant usage, select on sequence public.customers_id_seq to anon, authenticated;

alter table public.customers enable row level security;

drop policy if exists "Customers: public register" on public.customers;
drop policy if exists "Customers: users create own record" on public.customers;
drop policy if exists "Customers: users read own record" on public.customers;
drop policy if exists "Customers: users update own record" on public.customers;
drop policy if exists "Customers: admins manage customers" on public.customers;

-- Visitante: pode criar um cadastro sem vincular uma conta.
create policy "Customers: public register"
on public.customers
for insert
to anon
with check (
  user_id is null
  and btrim(full_name) <> ''
);

-- Conta autenticada: só pode criar o próprio cadastro.
create policy "Customers: users create own record"
on public.customers
for insert
to authenticated
with check (
  user_id = auth.uid()
  and btrim(full_name) <> ''
);

create policy "Customers: users read own record"
on public.customers
for select
to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Customers: users update own record"
on public.customers
for update
to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

create policy "Customers: admins manage customers"
on public.customers
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

commit;
