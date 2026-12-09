import { useState, type FormEvent } from 'react'

export type Product = {
  id: number
  name: string
  category: string
  price: string
  image: string
}

interface AdminProps {
  products: Product[]
  setProducts: (products: Product[]) => void
}

export default function Admin({ products, setProducts }: AdminProps) {
  const [logged, setLogged] = useState(() => sessionStorage.getItem('mencantos-admin') === 'true')
  const [active, setActive] = useState<'dashboard' | 'products' | 'orders'>('dashboard')
  const [loginError, setLoginError] = useState('')

  function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email'))
    const password = String(data.get('password'))

    if (email === 'admin@mencantos.com' && password === '123456') {
      sessionStorage.setItem('mencantos-admin', 'true')
      setLogged(true)
      setLoginError('')
    } else {
      setLoginError('E-mail ou senha incorretos.')
    }
  }

  function logout() {
    sessionStorage.removeItem('mencantos-admin')
    setLogged(false)
  }

  function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const next: Product = {
      id: Date.now(),
      name: String(data.get('name')),
      category: String(data.get('category')),
      price: `R$ ${String(data.get('price')).replace('.', ',')}`,
      image: String(data.get('image')) || 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=900&q=85',
    }
    setProducts([...products, next])
    form.reset()
  }

  function removeProduct(id: number) {
    setProducts(products.filter((product) => product.id !== id))
  }

  if (!logged) {
    return (
      <main className="admin-login-page">
        <form className="admin-login-card" onSubmit={handleLogin}>
          <p className="eyebrow">Área administrativa</p>
          <h1>M Encantos</h1>
          <p>Entre para gerenciar a loja.</p>
          <label>
            E-mail
            <input name="email" type="email" placeholder="admin@mencantos.com" required />
          </label>
          <label>
            Senha
            <input name="password" type="password" placeholder="Sua senha" required />
          </label>
          {loginError && <p className="admin-error">{loginError}</p>}
          <button className="admin-primary" type="submit">Entrar</button>
          <a className="admin-back" href="#inicio">Voltar para a loja</a>
        </form>
      </main>
    )
  }

  const total = products.reduce((sum, product) => {
    const value = Number(product.price.replace('R$ ', '').replace('.', '').replace(',', '.'))
    return sum + (Number.isFinite(value) ? value : 0)
  }, 0)

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-logo" href="#inicio">M ENCANTOS<span>ACESSÓRIOS</span></a>
        <nav>
          <button className={active === 'dashboard' ? 'active' : ''} onClick={() => setActive('dashboard')}>Visão geral</button>
          <button className={active === 'products' ? 'active' : ''} onClick={() => setActive('products')}>Produtos</button>
          <button className={active === 'orders' ? 'active' : ''} onClick={() => setActive('orders')}>Pedidos</button>
        </nav>
        <button className="admin-logout" onClick={logout}>Sair da área administrativa</button>
      </aside>

      <section className="admin-content">
        {active === 'dashboard' && (
          <>
            <div className="admin-heading"><div><p className="eyebrow">Painel</p><h1>Visão geral</h1></div><a href="#inicio">Ver loja</a></div>
            <div className="admin-stat-grid">
              <article><span>Produtos cadastrados</span><strong>{products.length}</strong></article>
              <article><span>Pedidos hoje</span><strong>8</strong></article>
              <article><span>Valor em catálogo</span><strong>R$ {total.toFixed(2).replace('.', ',')}</strong></article>
              <article><span>Visitas hoje</span><strong>124</strong></article>
            </div>
            <div className="admin-card"><h2>Produtos recentes</h2>{products.slice(-4).reverse().map((product) => <div className="admin-product-row" key={product.id}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.category}</small></span><b>{product.price}</b></div>)}</div>
          </>
        )}

        {active === 'products' && (
          <>
            <div className="admin-heading"><div><p className="eyebrow">Catálogo</p><h1>Produtos</h1></div></div>
            <div className="admin-products-layout">
              <form className="admin-card admin-product-form" onSubmit={addProduct}>
                <h2>Novo produto</h2>
                <label>Nome<input name="name" required placeholder="Ex: Colar Encanto" /></label>
                <label>Categoria<select name="category"><option>Acessórios</option><option>Semijoias</option><option>Colares</option><option>Brincos</option><option>Anéis</option><option>Pulseiras</option></select></label>
                <label>Preço<input name="price" required placeholder="89.90" /></label>
                <label>URL da imagem<input name="image" placeholder="https://..." /></label>
                <button className="admin-primary" type="submit">Adicionar produto</button>
              </form>
              <div className="admin-card admin-product-list"><h2>Produtos cadastrados</h2>{products.map((product) => <div className="admin-product-row" key={product.id}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.category}</small></span><b>{product.price}</b><button onClick={() => removeProduct(product.id)} aria-label={`Excluir ${product.name}`}>Excluir</button></div>)}</div>
            </div>
          </>
        )}

        {active === 'orders' && (
          <><div className="admin-heading"><div><p className="eyebrow">Vendas</p><h1>Pedidos</h1></div></div><div className="admin-card"><div className="admin-order-row"><span>#1008</span><strong>Maria Silva</strong><b>R$ 219,90</b><em>Pago</em></div><div className="admin-order-row"><span>#1007</span><strong>Ana Souza</strong><b>R$ 129,90</b><em>Pago</em></div><div className="admin-order-row"><span>#1006</span><strong>Juliana Lima</strong><b>R$ 349,90</b><em>Pendente</em></div></div></>
        )}
      </section>
    </main>
  )
}
