-- Garante perfis para usuários existentes e corrige o acesso administrativo.
-- Seguro para executar várias vezes no SQL Editor do Supabase.

begin;

grant usage on schema public to anon, authenticated;

grant select on table public.profiles to authenticated;
grant insert, update, delete on table public.profiles to authenticated;

alter table public.profiles enable row level security;

drop policy if exists "Profiles: users read own profile" on public.profiles;
drop policy if exists "Profiles: admins manage profiles" on public.profiles;

create policy "Profiles: users read own profile"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

create policy "Profiles: admins manage profiles"
on public.profiles for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Cria perfis faltantes para todas as contas já cadastradas.
insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', ''),
  'customer'
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
);

-- Configura a conta administrativa informada para o projeto.
alter table public.profiles disable trigger profiles_prevent_role_change;

insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', 'Administrador'),
  'admin'
from auth.users u
where lower(u.email) = lower('guerrarogerio9@gmail.com')
on conflict (id) do update
set
  full_name = excluded.full_name,
  role = 'admin';

alter table public.profiles enable trigger profiles_prevent_role_change;

commit;

-- Validação:
-- select u.email, p.full_name, p.role
-- from auth.users u
-- left join public.profiles p on p.id = u.id
-- where lower(u.email) = lower('guerrarogerio9@gmail.com');
