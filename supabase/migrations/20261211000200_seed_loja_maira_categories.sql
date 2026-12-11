-- Categorias iniciais da Loja Maíra
-- Seguro para executar várias vezes.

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
