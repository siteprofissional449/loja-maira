begin;

-- Permite que visitantes façam o cadastro simples da Loja Maíra.
-- Os dados permanecem protegidos contra leitura pública pelas políticas RLS.

grant insert on table public.customers to anon;
grant usage, select on sequence public.customers_id_seq to anon;

drop policy if exists "Customers: public register" on public.customers;
create policy "Customers: public register"
  on public.customers for insert
  to anon
  with check (
    user_id is null
    and full_name is not null
    and btrim(full_name) <> ''
  );

-- Amplia os canais de venda existentes para o painel de controle.
alter table public.orders drop constraint if exists orders_source_check;
alter table public.orders add constraint orders_source_check
  check (source in ('loja', 'whatsapp', 'internet', 'porta_a_porta'));

create index if not exists customers_full_name_idx
  on public.customers(full_name);
create index if not exists orders_payment_status_idx
  on public.orders(payment_status);
create index if not exists orders_source_idx
  on public.orders(source);

commit;
