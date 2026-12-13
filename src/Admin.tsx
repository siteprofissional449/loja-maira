import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase } from './utils/supabase'

export type Product = {
  id: number
  name: string
  category: string
  price: string
  image: string
  categoryId?: number
  source?: 'local' | 'supabase'
}

export type Customer = {
  id: number
  full_name: string
  phone: string | null
  address: string | null
  created_at: string
}

export type CustomerSale = {
  id: number
  order_number: string | null
  customer_id: number | null
  customer_name: string | null
  customer_phone: string | null
  total: number
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  source: 'loja' | 'whatsapp' | 'internet' | 'porta_a_porta'
  status: string
  notes: string | null
  created_at: string
}

interface AdminProps {
  products: Product[]
  setProducts: (products: Product[]) => void
}

export default function Admin({ products, setProducts }: AdminProps) {
  const [logged, setLogged] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [active, setActive] = useState<'dashboard' | 'products' | 'orders' | 'customers'>('dashboard')
  const [loginError, setLoginError] = useState('')
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerSales, setCustomerSales] = useState<CustomerSale[]>([])
  const [loadingCustomers, setLoadingCustomers] = useState(true)
  const [customerSearch, setCustomerSearch] = useState('')

  async function checkAdminSession() {
    const { data: { session } } = await supabase.auth.getSession()

    if (!session?.user) {
      setLogged(false)
      setCheckingSession(false)
      return
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .maybeSingle()

    setLogged(profile?.role === 'admin')
    setCheckingSession(false)
  }

  useEffect(() => {
    checkAdminSession()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAdminSession()
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!logged) return

    async function loadCategories() {
      setLoadingCategories(true)
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .eq('is_published', true)
        .order('sort_order')

      if (error) {
        setLoginError(`Não foi possível carregar as categorias: ${error.message}`)
      } else if (data) {
        setCategories(data.map((category) => ({ id: Number(category.id), name: category.name })))
      }

      setLoadingCategories(false)
    }

    loadCategories()
  }, [logged])

  useEffect(() => {
    if (!logged) return

    async function loadCustomerData() {
      setLoadingCustomers(true)

      const [customersResult, salesResult] = await Promise.all([
        supabase
          .from('customers')
          .select('id, full_name, phone, address, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('orders')
          .select('id, order_number, customer_id, customer_name, customer_phone, total, payment_status, source, status, notes, created_at')
          .order('created_at', { ascending: false }),
      ])

      if (!customersResult.error && customersResult.data) {
        setCustomers(customersResult.data as Customer[])
      }

      if (!salesResult.error && salesResult.data) {
        setCustomerSales(salesResult.data as CustomerSale[])
      }

      setLoadingCustomers(false)
    }

    loadCustomerData()
  }, [logged])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email'))
    const password = String(data.get('password'))

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error || !authData.user) {
      await supabase.auth.signOut()

      if (error?.code === 'email_not_confirmed') {
        setLoginError('Confirme o e-mail no Supabase antes de entrar.')
      } else if (error?.code === 'invalid_credentials') {
        setLoginError('E-mail ou senha incorretos. Confira a senha criada no Supabase.')
      } else {
        setLoginError(error?.message || 'Não foi possível acessar o Supabase.')
      }
      return
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .maybeSingle()

    if (profileError) {
      await supabase.auth.signOut()
      setLogged(false)
      setLoginError(`Não foi possível verificar o perfil administrativo no Supabase: ${profileError.message}`)
      return
    }

    if (!profile) {
      await supabase.auth.signOut()
      setLogged(false)
      setLoginError('Perfil administrativo não encontrado. Configure a conta no Supabase.')
      return
    }

    if (profile.role !== 'admin') {
      await supabase.auth.signOut()
      setLogged(false)
      setLoginError('Esta conta não possui acesso administrativo.')
      return
    }

    setLogged(true)
    setLoginError('')
  }

  async function logout() {
    await supabase.auth.signOut()
    setLogged(false)
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const categoryName = String(data.get('category')).trim()
    const category = await ensureCategory(categoryName)
    const priceInput = String(data.get('price')).replace(',', '.')
    const price = Number(priceInput)

    if (!Number.isFinite(price) || price < 0) {
      setLoginError('Informe um preço válido.')
      return
    }

    if (!category) {
      setLoginError('Não foi possível preparar a categoria selecionada no Supabase. Confira a tabela categories e as permissões administrativas.')
      return
    }

    const productName = String(data.get('name')).trim()
    if (!productName) {
      setLoginError('Informe o nome do produto.')
      return
    }

    let imageUrl = String(data.get('image')).trim()

    if (imageFile) {
      const uploadedUrl = await uploadProductImage(imageFile)
      if (!uploadedUrl) return
      imageUrl = uploadedUrl
    }

    if (!imageUrl) {
      setLoginError('Informe uma URL ou selecione uma foto.')
      return
    }

    const { data: created, error } = await supabase
      .from('products')
      .insert({
        category_id: category.id,
        name: productName,
        price,
        image_url: imageUrl,
        is_published: true,
        featured: false,
      })
      .select('id, name, price, image_url, category_id')
      .single()

    if (error || !created) {
      setLoginError(`Não foi possível publicar no Supabase: ${error?.message || 'erro desconhecido'}`)
      return
    }

    const createdProduct: Product = {
      id: Number(created.id),
      name: created.name,
      category: categoryName,
      price: `R$ ${Number(created.price).toFixed(2).replace('.', ',')}`,
      image: created.image_url || imageUrl,
      categoryId: Number(created.category_id),
      source: 'supabase',
    }

    setProducts([createdProduct, ...products])
    form.reset()
    setImageFile(null)
    setImagePreview('')
    setLoginError('')
  }

  async function removeProduct(product: Product) {
    if (product.source === 'supabase') {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id)

      if (error) {
        setLoginError('Não foi possível excluir o produto no Supabase.')
        return
      }
    }

    setProducts(products.filter((item) => item.id !== product.id))
  }

  function handleImageSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null

    if (!file) {
      setImageFile(null)
      setImagePreview('')
      return
    }

    if (!file.type.startsWith('image/')) {
      setLoginError('Selecione um arquivo de imagem válido.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setLoginError('A imagem deve ter no máximo 5 MB.')
      event.target.value = ''
      return
    }

    setLoginError('')
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  async function uploadProductImage(file: File) {
    setUploadingImage(true)
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const safeExtension = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension) ? extension : 'jpg'
    const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${safeExtension}`

    const { error } = await supabase.storage
      .from('product-images')
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      })

    setUploadingImage(false)

    if (error) {
      setLoginError(`Não foi possível enviar a imagem: ${error.message}`)
      return null
    }

    const { data } = supabase.storage.from('product-images').getPublicUrl(path)
    return data.publicUrl
  }

  async function ensureCategory(categoryName: string) {
    if (!categoryName) {
      setLoginError('Selecione uma categoria antes de publicar.')
      return null
    }

    const normalizedName = categoryName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
    const existing = categories.find((item) =>
      item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase() === normalizedName
    )
    if (existing) return existing

    const { data: foundByName, error: nameError } = await supabase
      .from('categories')
      .select('id, name')
      .ilike('name', `%${categoryName}%`)
      .eq('is_published', true)
      .limit(1)
      .maybeSingle()

    if (foundByName) {
      const category = { id: Number(foundByName.id), name: foundByName.name }
      setCategories((current) => current.some((item) => item.id === category.id) ? current : [...current, category])
      return category
    }

    const slug = normalizedName.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const { data: foundBySlug, error: slugError } = await supabase
      .from('categories')
      .select('id, name')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle()

    if (foundBySlug) {
      const category = { id: Number(foundBySlug.id), name: foundBySlug.name }
      setCategories((current) => current.some((item) => item.id === category.id) ? current : [...current, category])
      return category
    }

    setLoginError(`Categoria não encontrada no Supabase: ${nameError?.message || slugError?.message || `não existe “${categoryName}”`}`)
    return null
  }

  async function createSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const customerId = Number(data.get('customerId'))
    const total = Number(String(data.get('total')).replace(',', '.'))
    const source = String(data.get('source')) as CustomerSale['source']
    const paymentStatus = String(data.get('paymentStatus')) as CustomerSale['payment_status']
    const notes = String(data.get('notes') || '').trim()

    const customer = customers.find((item) => item.id === customerId)
    if (!customer) {
      setLoginError('Selecione um cliente cadastrado.')
      return
    }

    if (!Number.isFinite(total) || total < 0) {
      setLoginError('Informe um valor de venda válido.')
      return
    }

    const orderNumber = `LM-${Date.now()}`
    const { data: created, error } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        customer_id: customer.id,
        customer_name: customer.full_name,
        customer_phone: customer.phone,
        shipping_address: customer.address ? { address: customer.address } : null,
        source,
        payment_status: paymentStatus,
        status: 'confirmed',
        subtotal: total,
        shipping_total: 0,
        discount_total: 0,
        total,
        notes: notes || null,
      })
      .select('id, order_number, customer_id, customer_name, customer_phone, total, payment_status, source, status, notes, created_at')
      .single()

    if (error || !created) {
      setLoginError(`Não foi possível registrar a venda: ${error?.message || 'erro desconhecido'}`)
      return
    }

    setCustomerSales((current) => [created as CustomerSale, ...current])
    form.reset()
    setLoginError('')
  }

  async function updateSalePayment(saleId: number, paymentStatus: CustomerSale['payment_status']) {
    const { error } = await supabase
      .from('orders')
      .update({ payment_status: paymentStatus })
      .eq('id', saleId)

    if (error) {
      setLoginError(`Não foi possível atualizar o pagamento: ${error.message}`)
      return
    }

    setCustomerSales((current) => current.map((sale) => sale.id === saleId ? { ...sale, payment_status: paymentStatus } : sale))
  }

  async function deleteCustomer(customer: Customer) {
    const confirmed = window.confirm(`Excluir o cliente "${customer.full_name}"? O histórico de vendas será preservado.`)
    if (!confirmed) return

    const { error } = await supabase
      .from('customers')
      .delete()
      .eq('id', customer.id)

    if (error) {
      setLoginError(`Não foi possível excluir o cliente: ${error.message}`)
      return
    }

    setCustomers((current) => current.filter((item) => item.id !== customer.id))
    setLoginError('')
  }

  if (checkingSession) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <p className="eyebrow">Área administrativa</p>
          <h1>M Encantos</h1>
          <p>Verificando acesso...</p>
        </div>
      </main>
    )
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
            <input name="email" type="email" placeholder="guerrarogerio9@gmail.com" required />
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

  const paidTotal = customerSales
    .filter((sale) => sale.payment_status === 'paid')
    .reduce((sum, sale) => sum + Number(sale.total || 0), 0)
  const pendingTotal = customerSales
    .filter((sale) => sale.payment_status === 'pending')
    .reduce((sum, sale) => sum + Number(sale.total || 0), 0)
  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
  const filteredCustomers = customers.filter((customer) => {
    const search = customerSearch.toLowerCase().trim()
    return !search
      || customer.full_name.toLowerCase().includes(search)
      || (customer.phone || '').toLowerCase().includes(search)
      || (customer.address || '').toLowerCase().includes(search)
  })

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-logo" href="#inicio">M ENCANTOS<span>ACESSÓRIOS</span></a>
        <nav>
          <button className={active === 'dashboard' ? 'active' : ''} onClick={() => setActive('dashboard')}>Visão geral</button>
          <button className={active === 'products' ? 'active' : ''} onClick={() => setActive('products')}>Produtos</button>
          <button className={active === 'customers' ? 'active' : ''} onClick={() => setActive('customers')}>Clientes</button>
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
              <article><span>Total de clientes</span><strong>{customers.length}</strong></article>
              <article><span>Valor em catálogo</span><strong>R$ {total.toFixed(2).replace('.', ',')}</strong></article>
              <article><span>Total a receber</span><strong>{formatCurrency(pendingTotal)}</strong></article>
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
                <label>Categoria<select name="category" required disabled={loadingCategories}>{loadingCategories ? <option value="">Carregando categorias...</option> : categories.length > 0 ? <><option value="" disabled>Selecione uma categoria</option>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</> : <><option value="" disabled>Selecione uma categoria</option><option value="Acessórios">Acessórios</option><option value="Roupas">Roupas</option><option value="Semijoias">Semijoias</option><option value="Colares">Colares</option><option value="Brincos">Brincos</option><option value="Anéis">Anéis</option><option value="Pulseiras">Pulseiras</option></>}</select></label>
                <label>Preço<input name="price" required placeholder="89.90" inputMode="decimal" /></label>
                <label>URL da imagem<input name="image" placeholder="https://..." /></label>
                <label>Ou selecione uma foto<input className="admin-file-input" name="imageFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleImageSelection} /></label>
                {imagePreview && <div className="admin-image-preview"><img src={imagePreview} alt="Prévia da imagem selecionada" /></div>}
                {loginError && <p className="admin-error">{loginError}</p>}
                <button className="admin-primary" type="submit" disabled={uploadingImage || loadingCategories}>{loadingCategories ? 'Carregando categorias...' : uploadingImage ? 'Enviando foto...' : 'Adicionar produto'}</button>
              </form>
              <div className="admin-card admin-product-list"><h2>Produtos cadastrados</h2>{products.map((product) => <div className="admin-product-row" key={product.id}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.category}</small></span><b>{product.price}</b><button onClick={() => removeProduct(product)} aria-label={`Excluir ${product.name}`}>Excluir</button></div>)}</div>
            </div>
          </>
        )}

        {active === 'customers' && (
          <>
            <div className="admin-heading">
              <div><p className="eyebrow">Cadastro</p><h1>Clientes</h1></div>
              <strong>{customers.length} cliente(s)</strong>
            </div>
            <div className="admin-card">
              <label>Pesquisar
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(event) => setCustomerSearch(event.target.value)}
                  placeholder="Nome, telefone ou endereço"
                />
              </label>
              {loadingCustomers ? (
                <p>Carregando clientes...</p>
              ) : filteredCustomers.length === 0 ? (
                <p>Nenhum cliente encontrado.</p>
              ) : (
                <div className="customer-list">
                  {filteredCustomers.map((customer) => {
                    const sales = customerSales.filter((sale) => sale.customer_id === customer.id)
                    const customerPending = sales
                      .filter((sale) => sale.payment_status === 'pending')
                      .reduce((sum, sale) => sum + Number(sale.total || 0), 0)
                    return (
                      <article className="customer-row" key={customer.id}>
                        <div>
                          <strong>{customer.full_name}</strong>
                          <small>{customer.phone || 'Telefone não informado'}</small>
                          <small>{customer.address || 'Endereço não informado'}</small>
                        </div>
                        <div>
                          <span>{sales.length} compra(s)</span>
                          <b>Pendente: {formatCurrency(customerPending)}</b>
                          <button
                            type="button"
                            className="customer-delete-button"
                            onClick={() => deleteCustomer(customer)}
                          >
                            Excluir cliente
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {active === 'orders' && (
          <>
            <div className="admin-heading">
              <div><p className="eyebrow">Financeiro</p><h1>Vendas e pagamentos</h1></div>
            </div>
            <div className="admin-stat-grid">
              <article><span>Recebido</span><strong>{formatCurrency(paidTotal)}</strong></article>
              <article><span>Total a receber</span><strong>{formatCurrency(pendingTotal)}</strong></article>
              <article><span>Vendas registradas</span><strong>{customerSales.length}</strong></article>
            </div>
            <div className="admin-sales-layout">
              <form className="admin-card admin-product-form" onSubmit={createSale}>
                <h2>Nova venda</h2>
                <label>Cliente
                  <select name="customerId" required disabled={loadingCustomers}>
                    <option value="">Selecione um cliente</option>
                    {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.full_name}</option>)}
                  </select>
                </label>
                <label>Valor da venda
                  <input name="total" inputMode="decimal" placeholder="199,90" required />
                </label>
                <label>Tipo de venda
                  <select name="source" defaultValue="internet">
                    <option value="internet">Venda pela internet</option>
                    <option value="porta_a_porta">Venda porta a porta</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="loja">Loja</option>
                  </select>
                </label>
                <label>Situação do pagamento
                  <select name="paymentStatus" defaultValue="pending">
                    <option value="pending">Pendente</option>
                    <option value="paid">Pago</option>
                    <option value="failed">Falhou</option>
                    <option value="refunded">Reembolsado</option>
                  </select>
                </label>
                <label>Observações
                  <input name="notes" placeholder="Opcional" />
                </label>
                {loginError && <p className="admin-error">{loginError}</p>}
                <button className="admin-primary" type="submit">Registrar venda</button>
              </form>

              <div className="admin-card">
                <h2>Histórico de vendas</h2>
                {customerSales.length === 0 ? <p>Nenhuma venda registrada.</p> : customerSales.map((sale) => (
                  <article className="admin-sale-row" key={sale.id}>
                    <div>
                      <strong>{sale.customer_name || 'Cliente não identificado'}</strong>
                      <small>{sale.order_number || `Venda #${sale.id}`} · {sale.source === 'porta_a_porta' ? 'Porta a porta' : sale.source === 'internet' ? 'Internet' : sale.source}</small>
                    </div>
                    <b>{formatCurrency(Number(sale.total))}</b>
                    <select
                      aria-label={`Pagamento da venda ${sale.order_number || sale.id}`}
                      value={sale.payment_status}
                      onChange={(event) => updateSalePayment(sale.id, event.target.value as CustomerSale['payment_status'])}
                    >
                      <option value="pending">Pendente</option>
                      <option value="paid">Pago</option>
                      <option value="failed">Falhou</option>
                      <option value="refunded">Reembolsado</option>
                    </select>
                  </article>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  )
}
