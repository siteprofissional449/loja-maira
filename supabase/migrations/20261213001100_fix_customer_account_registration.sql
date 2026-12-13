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

create policy "Customers: public register"
on public.customers for insert to anon
with check (
  user_id is null
  and btrim(full_name) <> ''
);

create policy "Customers: users create own record"
on public.customers for insert to authenticated
with check (
  user_id = auth.uid()
  and btrim(full_name) <> ''
);

create policy "Customers: users read own record"
on public.customers for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy "Customers: users update own record"
on public.customers for update to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

create policy "Customers: admins manage customers"
on public.customers for all to authenticated
using (public.is_admin())
with check (public.is_admin());

create index if not exists customers_full_name_idx on public.customers(full_name);
create index if not exists customers_phone_idx on public.customers(phone);
create index if not exists customers_email_idx on public.customers(email);

alter table public.profiles disable trigger profiles_prevent_role_change;

insert into public.profiles (id, full_name, role)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', 'Administrador'), 'admin'
from auth.users u
where lower(u.email) = lower('guerrarogerio9@gmail.com')
on conflict (id) do update set role = 'admin';

alter table public.profiles enable trigger profiles_prevent_role_change;

commit;
