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

interface AdminProps {
  products: Product[]
  setProducts: (products: Product[]) => void
}

export default function Admin({ products, setProducts }: AdminProps) {
  const [logged, setLogged] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [active, setActive] = useState<'dashboard' | 'products' | 'orders'>('dashboard')
  const [loginError, setLoginError] = useState('')
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)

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

        {active === 'orders' && (
          <><div className="admin-heading"><div><p className="eyebrow">Vendas</p><h1>Pedidos</h1></div></div><div className="admin-card"><div className="admin-order-row"><span>#1008</span><strong>Maria Silva</strong><b>R$ 219,90</b><em>Pago</em></div><div className="admin-order-row"><span>#1007</span><strong>Ana Souza</strong><b>R$ 129,90</b><em>Pago</em></div><div className="admin-order-row"><span>#1006</span><strong>Juliana Lima</strong><b>R$ 349,90</b><em>Pendente</em></div></div></>
        )}
      </section>
    </main>
  )
}
