-- Privilégios PostgreSQL complementares às políticas RLS da Loja Maíra.
-- RLS continua responsável pelos filtros de segurança.

-- Leitura pública dos dados publicados.
grant select on table public.categories to anon, authenticated;
grant select on table public.products to anon, authenticated;

-- Perfis autenticados.
grant select on table public.profiles to authenticated;

grant select, insert, update on table public.customers to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_items to authenticated;

-- Escritura administrativa protegida pelas políticas RLS.
grant insert, update, delete on table public.categories to authenticated;
grant insert, update, delete on table public.products to authenticated;
grant insert, update, delete on table public.product_stock to authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;

-- Sequências necessárias para inserts nas tabelas com identity bigint.
grant usage, select on sequence
  public.categories_id_seq,
  public.products_id_seq,
  public.customers_id_seq,
  public.orders_id_seq,
  public.order_items_id_seq
  to authenticated;
