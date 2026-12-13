# Documentação Técnica — Loja M Encantos

## Visão geral

Este projeto é uma loja virtual de roupas, semijoias e acessórios, desenvolvida como uma aplicação web responsiva. A loja permite navegar por produtos e categorias, usar carrinho de compras, cadastrar e autenticar clientes, visualizar o WhatsApp da loja e administrar produtos, categorias, clientes e vendas.

## Estrutura da loja

### Área pública

- Página inicial com produtos em destaque.
- Navegação por novidades, vestidos, blusas, roupas, acessórios e promoções.
- Pesquisa visual, carrinho persistido no navegador e cadastro/login de clientes.
- Produtos cadastrados no Supabase, com atualizações exibidas em tempo real no catálogo.
- Contato pelo WhatsApp para suporte e finalização de pedidos.
- Área administrativa acessível pelo rodapé da loja.

### Área administrativa

- Visão geral com indicadores da loja.
- Gerenciamento de produtos e categorias.
- Upload de fotos para o bucket `product-images`.
- Consulta e exclusão de clientes.
- Registro de vendas com cliente, valor, origem e situação do pagamento.
- Consulta e atualização do histórico de vendas.

Ao excluir um cliente, a vinculação nas vendas é removida com `ON DELETE SET NULL`, preservando o histórico de pedidos e vendas. A política RLS permite essa exclusão somente para usuários administrativos.

## Tecnologias

- React 19.
- TypeScript.
- Vite 8.
- CSS responsivo.
- Supabase para autenticação, banco PostgreSQL, armazenamento e realtime.
- Git e GitHub para versionamento.
- Vercel para hospedagem e implantação contínua.
- WhatsApp para atendimento e finalização manual de pedidos.

## Estrutura do projeto

```text
src/
  Admin.tsx                 Área administrativa
  App.tsx                   Loja pública, conta do cliente e rotas por hash
  App.css                   Estilos gerais da aplicação
  index.css                 Estilos base
  main.tsx                  Inicialização da aplicação React
  assets/                   Imagens locais da interface
  utils/supabase.ts         Inicialização segura do cliente Supabase

supabase/
  migrations/               Migrações SQL do banco e políticas RLS

public/                     Arquivos públicos acessíveis pela aplicação
index.html                  Documento HTML principal
package.json                Dependências e scripts do projeto
vite.config.ts              Configuração do Vite
tsconfig*.json             Configurações TypeScript
eslint.config.js           Configuração de lint
```

## Supabase

### Banco de dados

O banco utiliza PostgreSQL pelo Supabase. Entre as tabelas principais estão:

- `profiles`: perfil e função administrativa dos usuários.
- `customers`: dados dos clientes cadastrados.
- `categories`: categorias dos produtos.
- `products`: catálogo e publicação de produtos.
- `product_stock`: controle de estoque.
- `orders`: vendas e pedidos.
- `order_items`: itens associados aos pedidos.

As migrações estão na pasta `supabase/migrations/` e incluem a criação das tabelas, índices, grants, gatilhos e políticas RLS.

### Autenticação

O cadastro usa o Supabase Auth para criar usuários com e-mail e senha. O registro público cria o cadastro na tabela `customers`. Perfis administrativos são definidos pela tabela `profiles` e pela função `public.is_admin()`.

A confirmação de e-mail pode ser exigida conforme a configuração ativa no Supabase. Essa configuração deve ser habilitada ou desabilitada no painel Authentication do projeto, conforme a operação desejada.

### Segurança e RLS

As tabelas sensíveis usam Row Level Security. As políticas definem, em resumo:

- Clientes podem criar, consultar e atualizar apenas o próprio cadastro.
- Administradores podem gerenciar clientes e pedidos.
- Visitantes podem realizar o cadastro público sem vincular uma conta existente.
- Somente administradores podem excluir clientes.
- Pedidos pertencentes ao usuário ou ao administrador seguem as políticas de consulta e gerenciamento.

Os privilégios do PostgreSQL e as políticas RLS são complementares. Front-end deve ser considerado apenas uma interface; toda autorização sensível precisa continuar protegida no Supabase.

### Armazenamento

O bucket `product-images` recebe imagens dos produtos enviadas pela área administrativa. O conteúdo público deve permanecer limitado às imagens necessárias ao catálogo.

### Variáveis de ambiente

O projeto utiliza variáveis iniciadas por `VITE_` no ambiente de hospedagem:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Essas informações devem ser configuradas na Vercel ou no ambiente local. Nunca adicione senha, chave privada, token de serviço, segredo de webhook ou service role key ao repositório ou ao código público.

## GitHub

O código-fonte é versionado no GitHub. Alterações são registradas em commits na branch `main` e enviadas com `git push origin main`. Arquivos temporários, builds e configurações locais não devem ser commitados.

## Vercel

A Vercel hospeda o site e realiza implantação contínua após alterações enviadas ao GitHub. O projeto utiliza build Vite com o comando:

```text
npm run build
```

O diretório de saída é `dist/`. Na configuração da Vercel devem estar as variáveis de ambiente do Supabase descritas acima.

## Execução local

Pré-requisitos:

- Node.js.
- Dependências instaladas com `npm install`.

Comandos principais:

```text
npm run dev
npm run build
npm run lint
npm run preview
```

## Integração futura com Mercado Pago

A integração com Mercado Pago deverá ser feita preferencialmente por um backend seguro ou Edge Function do Supabase, nunca mantendo o access token no frontend.

Fases recomendadas:

1. Criar pedido no Supabase com status e valor pendentes.
2. Solicitar ao backend a criação da preferência ou checkout do Mercado Pago.
3. Retornar ao cliente o link de pagamento aprovado pelo Mercado Pago.
4. Receber notificações por webhook autenticado.
5. Atualizar o status da venda no Supabase.
6. Exibir confirmação ou falha na área administrativa e no checkout.

Requisitos adicionais:

- Configurar credenciais somente como variáveis secretas no servidor.
- Validar assinatura e origem dos webhooks.
- Conferir valores e pedidos no backend antes de registrar pagamento.
- Implementar idempotência para evitar pagamentos duplicados.
- Separar ambientes de teste e produção.
- Não armazenar dados completos de cartão no banco da loja.

## Integração futura de entregas

A entrega poderá começar com cálculo manual de frete e crescer para integração com transportadoras ou serviços de entrega.

Dados necessários:

- CEP de origem e destino.
- Dimensões e peso dos produtos.
- Valor declarado ou conteúdo da encomenda.
- Prazos e tipos de serviço disponíveis.
- Endereço completo do cliente.
- Código de rastreamento.

Recomendações:

- Criar uma tabela ou campos para endereço de entrega e rastreamento.
- Registrar o valor e o prazo do frete antes da confirmação do pedido.
- Integrar serviços via backend seguro.
- Atualizar status de entrega no painel administrativo.
- Separar entrega própria, correios e transportadoras como fontes futuras.

## Próximos passos recomendados

- Configurar produtos e estoque no painel administrativo.
- Testar cadastro, login, recuperação e exclusão de clientes.
- Revisar as políticas RLS no Supabase após novas funcionalidades.
- Adicionar recuperação de senha e confirmação de conta, conforme necessário.
- Implementar checkout completo e pagamentos pelo Mercado Pago.
- Adicionar cálculo de frete e acompanhamento de entregas.
- Criar testes automatizados para autenticação, cadastro e vendas.
- Fazer manutenção periódica das dependências e backups do banco.

## Observações finais

A documentação não contém credenciais, service role keys, tokens privados ou senhas. Os valores sensíveis devem permanecer exclusivamente nas configurações seguras do Supabase, Vercel e serviços externos.
