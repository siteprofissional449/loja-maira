import { useEffect, useState, type FormEvent } from 'react'
import Admin, { type Product } from './Admin'
import { supabase } from './utils/supabase'
import './App.css'

const STORE_PRODUCTION_URL = 'https://loja-maira.vercel.app'

function Icon({
	name,
}: {
	name: 'search' | 'user' | 'user-plus' | 'shield' | 'bag' | 'heart' | 'arrow' | 'menu'
}) {
	const paths = {
		search: (
			<>
				<circle cx="11" cy="11" r="6" />
				<path d="m16 16 4 4" />
			</>
		),
		user: (
			<>
				<circle cx="12" cy="8" r="4" />
				<path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
			</>
		),
		'user-plus': (
			<>
				<circle cx="9" cy="8" r="4" />
				<path d="M2.5 21a6.5 6.5 0 0 1 13 0" />
				<path d="M18 8v6" />
				<path d="M15 11h6" />
			</>
		),
		shield: (
			<>
				<path d="M12 2l8 4v6c0 6-4 10-8 10S4 12 4 8V6l8-4z" />
				<path d="M12 2v10" />
			</>
		),
		bag: (
			<>
				<path d="M5 8h14l-1 13H6L5 8Z" />
				<path d="M9 9V6a3 3 0 0 1 6 0v3" />
			</>
		),
		heart: (
			<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
		),
		arrow: (
			<>
				<path d="M5 12h14" />
				<path d="m14 7 5 5-5 5" />
			</>
		),
		menu: (
			<>
				<path d="M4 7h16" />
				<path d="M4 12h16" />
				<path d="M4 17h16" />
			</>
		),
	}

	return (
		<svg viewBox="0 0 24 24" aria-hidden="true">
			{paths[name]}
		</svg>
	)
}

type CartItem = Product & { quantity: number }

function parseCartPrice(price: string) {
	const clean = price.replace(/R\$|\s/gi, '').trim()
	if (!clean) return 0

	const normalized = clean.includes(',')
		? clean.replace(/\./g, '').replace(',', '.')
		: clean.replace(/,/g, '.')

	const value = Number(normalized)
	return Number.isFinite(value) ? value : 0
}

function App() {
	const [cart, setCart] = useState<CartItem[]>(() => {
		try {
			const saved = localStorage.getItem('mencantos-cart')
			const parsed = saved ? JSON.parse(saved) : []
			if (!Array.isArray(parsed)) return []

			return parsed
				.filter((item) => item && typeof item.id === 'number' && typeof item.name === 'string')
				.map((item) => ({ ...item, quantity: Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1 }))
		} catch {
			return []
		}
	})
	const [searchOpen, setSearchOpen] = useState(false)
	const [menuOpen, setMenuOpen] = useState(false)
	const [route, setRoute] = useState(() => window.location.hash.slice(1) || 'inicio')
	const [products, setProducts] = useState<Product[]>([])

	useEffect(() => {
		localStorage.removeItem('mencantos-products')

		async function loadSupabaseProducts() {
			const { data, error } = await supabase
				.from('products')
				.select('id, name, price, image_url, is_published, categories(name)')
				.eq('is_published', true)
				.order('created_at', { ascending: false })

			if (error) {
				setProducts([])
				return
			}

			const mapped = (data || []).map((product) => {
				const categoryRelation = product.categories as { name?: string } | { name?: string }[] | null
				const category = Array.isArray(categoryRelation)
					? categoryRelation[0]?.name
					: categoryRelation?.name

				return {
					id: Number(product.id),
					name: product.name,
					category: category || 'Acessórios',
					price: `R$ ${Number(product.price).toFixed(2).replace('.', ',')}`,
					image: product.image_url || '',
					source: 'supabase' as const,
				}
			})

			setProducts(mapped)
		}

		loadSupabaseProducts()

		const channel = supabase
			.channel('published-products')
			.on('postgres_changes', {
				event: '*',
				schema: 'public',
				table: 'products',
			}, () => {
				loadSupabaseProducts()
			})
			.subscribe()

		return () => {
			supabase.removeChannel(channel)
		}
	}, [])

	const cartCount = cart.reduce((total, item) => total + item.quantity, 0)

	const addToCart = (product: Product) => {
		setCart((current) => {
			const existing = current.find((item) => item.id === product.id)
			if (existing) {
				return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
			}
			return [...current, { ...product, quantity: 1 }]
		})
	}

	const removeFromCart = (productId: number) => {
		setCart((current) => current.filter((item) => item.id !== productId))
	}

	const changeQuantity = (productId: number, quantity: number) => {
		if (!Number.isFinite(quantity) || quantity < 1) {
			removeFromCart(productId)
			return
		}
		const safeQuantity = Math.min(99, Math.floor(quantity))
		setCart((current) => current.map((item) => item.id === productId ? { ...item, quantity: safeQuantity } : item))
	}

	useEffect(() => {
		const handleRoute = () => setRoute(window.location.hash.slice(1) || 'inicio')
		window.addEventListener('hashchange', handleRoute)
		return () => window.removeEventListener('hashchange', handleRoute)
	}, [])

	useEffect(() => {
		localStorage.setItem('mencantos-cart', JSON.stringify(cart))
	}, [cart])

	if (route === 'admin') {
		return <Admin products={products} setProducts={setProducts} />
	}

	if (!['inicio', 'home'].includes(route)) {
		return <StorePage route={route} products={products} cart={cart} cartCount={cartCount} addToCart={addToCart} removeFromCart={removeFromCart} changeQuantity={changeQuantity} />
	}

	return (
		<div className="store">
			<header className="header">
				<button
					className="menu-button"
					type="button"
					aria-label="Abrir menu"
					onClick={() => setMenuOpen(!menuOpen)}
				>
					<Icon name="menu" />
				</button>
				<a
					className="brand"
					href="#"
					aria-label="M Encantos Acessórios, página inicial"
				>
					M ENCANTOS<span>• ACESSÓRIOS</span>
				</a>

				<nav
					className={
						menuOpen ? 'nav nav-open' : 'nav'
					}
					aria-label="Navegação principal"
				>
					<a href="#novidades">Novidades</a>
					<a href="#vestidos">Vestidos</a>
					<a href="#blusas">Blusas</a>
					<a href="#roupas">Roupas</a>
					<a href="#acessorios">Acessórios</a>
					<a className="sale-link" href="#sale">
						Sale
					</a>
				</nav>

				<div className="header-actions">
					<button
						type="button"
						aria-label="Buscar"
						onClick={() => setSearchOpen(!searchOpen)}
					>
						<Icon name="search" />
					</button>
					<a
						className="desktop-action"
						href="#conta"
						aria-label="Cadastro e acesso do cliente"
					>
						<Icon name="user-plus" />
					</a>
					<a
						aria-label={`Carrinho com ${cartCount} itens`}
						className="bag-button"
						href="#carrinho"
					>
						<Icon name="bag" />
						<span>{cartCount}</span>
					</a>
				</div>

				{searchOpen && (
					<form className="search-bar" onSubmit={(event) => event.preventDefault()}>
						<input
							autoFocus
							type="search"
							placeholder="O que você procura?"
							aria-label="Buscar produtos"
						/>
						<button type="submit">
							<Icon name="arrow" />
						</button>
					</form>
				)}
			</header>

			<main>
				<section className="hero-section">
					<div className="hero-copy">
						<p className="eyebrow">Coleção nova • 2026</p>
						<h1>
							Sinta-se linda em
							<br />
							todos os momentos.
						</h1>
						<p className="hero-description">
							Pieces delicadas, confortáveis e feitas para destacar a sua
							essência.
						</p>
						<a
							className="primary-button"
							href="#novidades"
						>
							Ver novidades <Icon name="arrow" />
						</a>
					</div>
					<div
						className="hero-image"
						role="img"
						aria-label="Modelo usando vestido elegante"
					>
						<span className="image-label">New collection</span>
					</div>
				</section>

				<section
					className="benefits"
					aria-label="Benefícios da loja"
				>
					<div>
						<strong>12x sem juros</strong>
						<span>Para compras acima de R$ 100</span>
					</div>
					<div>
						<strong>Troca fácil</strong>
						<span>Primeira troca por nossa conta</span>
					</div>
					<div>
						<strong>Compra segura</strong>
						<span>Ambiente protegido e confiável</span>
					</div>
				</section>

				<section
					className="products-section"
					id="novidades"
				>
					<div className="section-heading">
						<div>
							<p className="eyebrow">Destaques da semana</p>
							<h2>Novidades que encantam</h2>
						</div>
						<a href="#todos">
							Ver todos <Icon name="arrow" />
						</a>
					</div>

					<div className="product-grid">
						{products.map((product) => (
							<article
								className="product-card"
								key={product.id}
							>
								<div className="product-image">
									<img
										src={product.image}
										alt={product.name}
									/>
									<button
										type="button"
										className="favorite"
										aria-label={`Adicionar ${product.name} aos favoritos`}
									>
										<Icon name="heart" />
									</button>
									<button
										type="button"
										className="quick-add"
										onClick={() => addToCart(product)}
									>
										Adicionar ao carrinho
									</button>
								</div>
								<p className="product-category">
									{product.category}
								</p>
								<div className="product-info">
									<h3>{product.name}</h3>
									<strong>{product.price}</strong>
								</div>
							</article>
						))}
					</div>
				</section>

				<section className="editorial">
					<div
						className="editorial-image"
						role="img"
						aria-label="Detalhes de roupas femininas"
					>
						<div className="editorial-tag">
							Favoritos
							<br />
							da estação
						</div>
					</div>
					<div className="editorial-copy">
						<p className="eyebrow">Seu estilo, sua história</p>
						<h2>
							Elegância que acompanha
							<br />
							cada capítulo.
						</h2>
						<p>
							Descubra peças versáteis para criar combinações únicas e viver
							cada momento com leveza.
						</p>
						<a className="text-link" href="#colecao">
						Explorar a coleção <Icon name="arrow" />
						</a>
					</div>
				</section>
			</main>

			<WhatsAppButton />

			<footer>
				<a className="brand footer-brand" href="#">
					M ENCANTOS<span>• ACESSÓRIOS</span>
				</a>
				<p>Semijoias e acessórios que realçam você.</p>
				<p>© 2026 M Encantos Acessórios · <a className="developer-credit" href="https://wa.me/5571981822539" target="_blank" rel="noopener noreferrer">Desenvolvido por Rogério Guerra</a></p>
				<a className="footer-admin" href="#admin">Área administrativa</a>
			</footer>
		</div>
	)
}

function WhatsAppButton() {
	return (
		<a
			className="whatsapp-button"
			href="https://wa.me/5571993002557?text=Olá!%20Gostaria%20de%20conhecer%20os%20acessórios%20da%20M%20Encantos%20Acessórios."
			target="_blank"
			rel="noopener noreferrer"
			aria-label="Conversar no WhatsApp"
		>
			<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M27.3 4.7A15.8 15.8 0 0 0 2.4 23.8L.1 32l8.4-2.2A15.8 15.8 0 0 0 16 31.9h0A15.8 15.8 0 0 0 27.3 4.7Zm-11.2 24.4a13 13 0 0 1-6.6-1.8l-.5-.3-5 1.3 1.3-4.9-.3-.5a13 13 0 1 1 11.1 6.2Zm7.1-9.7c-.4-.2-2.3-1.1-2.7-1.3-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.2 1.5-.2.3-.5.3-.9.1-2.3-1.1-3.8-2-5.3-4.6-.4-.7.4-.7 1.1-2.1.1-.3.1-.6 0-.8l-1.2-2.9c-.3-.8-.7-.7-.9-.7h-.8c-.3 0-.8.1-1.2.6-.4.4-1.6 1.5-1.6 3.7 0 2.2 1.6 4.3 1.8 4.6.2.3 3.1 4.8 7.6 6.7 2.8 1.2 3.9 1.3 5.3 1.1.9-.1 2.3-.9 2.6-1.8.3-.9.3-1.7.2-1.8-.1-.2-.4-.3-.8-.5Z" /></svg>
		</a>
	)
}

function PublicHeader({ cartCount }: { cartCount: number }) {
	return (
		<>
			<header className="header">
				<a className="brand" href="#inicio">M ENCANTOS<span>• ACESSÓRIOS</span></a>
				<nav className="nav" aria-label="Navegação principal">
					<a href="#novidades">Novidades</a>
					<a href="#vestidos">Vestidos</a>
					<a href="#blusas">Blusas</a>
					<a href="#roupas">Roupas</a>
					<a href="#acessorios">Acessórios</a>
					<a className="sale-link" href="#sale">Sale</a>
				</nav>
				<div className="header-actions">
					<a href="#conta" aria-label="Cadastro e acesso do cliente"><Icon name="user-plus" /></a>
					<a href="#carrinho" aria-label={`Carrinho com ${cartCount} itens`} className="bag-button"><Icon name="bag" /><span>{cartCount}</span></a>
				</div>
			</header>
		</>
	)
}

function PublicFooter() {
	return (
		<>
			<WhatsAppButton />
			<footer>
				<a className="brand footer-brand" href="#inicio">M ENCANTOS<span>• ACESSÓRIOS</span></a>
				<p>Semijoias e acessórios que realçam você.</p>
				<p>© 2026 M Encantos Acessórios · <a className="developer-credit" href="https://wa.me/5571981822539" target="_blank" rel="noopener noreferrer">Desenvolvido por Rogério Guerra</a></p>
				<a className="footer-admin" href="#admin">Área administrativa</a>
			</footer>
		</>
	)
}

function ClientRegistration() {
	const [mode, setMode] = useState<'register' | 'login'>('register')
	const [saving, setSaving] = useState(false)
	const [message, setMessage] = useState('')
	const [registered, setRegistered] = useState(false)

	async function handleRegister(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const form = event.currentTarget
		const data = new FormData(form)
		const fullName = String(data.get('fullName') || '').trim()
		const phone = String(data.get('phone') || '').trim()
		const address = String(data.get('address') || '').trim()
		const email = String(data.get('email') || '').trim().toLowerCase()
		const password = String(data.get('password') || '')

		if (!fullName || !phone || !address || !email || password.length < 6) {
			setMessage('Preencha todos os dados. A senha deve ter pelo menos 6 caracteres.')
			return
		}

		setSaving(true)
		setMessage('')

		const { data: authData, error: signUpError } = await supabase.auth.signUp({
			email,
			password,
			options: {
				data: { full_name: fullName },
				emailRedirectTo: `${STORE_PRODUCTION_URL}/#conta`,
			},
		})

		if (signUpError) {
			setSaving(false)
			console.error('[Loja Maíra] Supabase Auth signUp:', {
				status: signUpError.status,
				code: signUpError.code,
				message: signUpError.message,
			})

			const errorCode = signUpError.code?.toLowerCase()
			const errorMessage = signUpError.message.toLowerCase()

			if (signUpError.status === 429 || errorCode === 'over_email_send_rate_limit' || errorMessage.includes('rate limit')) {
				setMessage('O Supabase bloqueou temporariamente o envio de e-mails. Aguarde alguns minutos e tente novamente.')
			} else if (errorMessage.includes('already') || errorMessage.includes('registered') || errorMessage.includes('cadastrad')) {
				setMessage('Este e-mail já possui uma conta. Use a opção Entrar.')
			} else {
				setMessage(`Não foi possível criar sua conta: ${signUpError.message}`)
			}
			return
		}

		if (authData.user?.identities && authData.user.identities.length === 0) {
			setSaving(false)
			setMode('login')
			setMessage('Este e-mail já possui uma conta. Use sua senha para entrar.')
			return
		}

		const { data: sessionData } = await supabase.auth.getSession()
		const userId = sessionData.session?.user?.id || null
		const { error: customerError } = await supabase
			.from('customers')
			.insert({
				full_name: fullName,
				phone,
				address,
				email,
				user_id: userId,
			})

		setSaving(false)
		if (customerError) {
			console.error('[Loja Maíra] Supabase customers insert:', {
				code: customerError.code,
				message: customerError.message,
				details: customerError.details,
				hint: customerError.hint,
			})
			setMessage(`Não foi possível salvar o cadastro: ${customerError.message}`)
			return
		}

		form.reset()
		setRegistered(true)
		setMode('login')
		setMessage(authData.session
			? 'Cadastro concluído! Sua conta já está pronta.'
			: 'Cadastro concluído! Confirme o e-mail, caso solicitado, e entre na loja.')
	}

	async function handleLogin(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const form = event.currentTarget
		const data = new FormData(form)
		const email = String(data.get('email') || '').trim().toLowerCase()
		const password = String(data.get('password') || '')

		setSaving(true)
		setMessage('')
		const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password })
		setSaving(false)

		if (error || !authData.user) {
			setMessage(error?.code === 'email_not_confirmed'
				? 'Confirme o e-mail cadastrado antes de entrar.'
				: 'E-mail ou senha incorretos.')
			return
		}

		window.location.hash = 'inicio'
	}

	return (
		<div className="account-card customer-account-card">
			<div className="account-tabs" role="tablist" aria-label="Acesso de cliente">
				<button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setMessage('') }}>Cadastrar</button>
				<button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setMessage('') }}>Entrar</button>
			</div>

			{mode === 'register' ? (
				<form onSubmit={handleRegister}>
					<p className="eyebrow">Cadastro de cliente</p>
					<h1>Seus dados</h1>
					<label>Nome completo<input name="fullName" type="text" placeholder="Seu nome" autoComplete="name" required /></label>
					<label>Telefone<input name="phone" type="tel" placeholder="(71) 99999-9999" autoComplete="tel" required /></label>
					<label>E-mail<input name="email" type="email" placeholder="seu@email.com" autoComplete="email" required /></label>
					<label>Senha<input name="password" type="password" placeholder="Mínimo de 6 caracteres" autoComplete="new-password" minLength={6} required /></label>
					<label>Endereço<textarea name="address" placeholder="Rua, número, bairro e cidade" autoComplete="street-address" required /></label>
					{message && <p className="customer-registration-message">{message}</p>}
					<button type="submit" disabled={saving}>{saving ? 'Cadastrando...' : 'Cadastrar'}</button>
				</form>
			) : (
				<form onSubmit={handleLogin}>
					<p className="eyebrow">Minha conta</p>
					<h1>Entrar na loja</h1>
					<label>E-mail<input name="email" type="email" placeholder="seu@email.com" autoComplete="email" required /></label>
					<label>Senha<input name="password" type="password" placeholder="Sua senha" autoComplete="current-password" required /></label>
					{message && <p className="customer-registration-message">{message}</p>}
					<button type="submit" disabled={saving}>{saving ? 'Entrando...' : registered ? 'Entrar na loja' : 'Entrar'}</button>
				</form>
			)}
		</div>
	)
}

function StorePage({ route, products, cart, cartCount, addToCart, removeFromCart, changeQuantity }: { route: string; products: Product[]; cart: CartItem[]; cartCount: number; addToCart: (product: Product) => void; removeFromCart: (productId: number) => void; changeQuantity: (productId: number, quantity: number) => void }) {
	if (route === 'conta') {
		return <div className="store"><PublicHeader cartCount={cartCount} /><main className="account-page"><ClientRegistration /></main><PublicFooter /></div>
	}

	if (route === 'carrinho') {
		const total = cart.reduce((sum, item) => sum + parseCartPrice(item.price) * item.quantity, 0)
		const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', {
			style: 'currency',
			currency: 'BRL',
		}).format(value)
		const message = encodeURIComponent(`Olá! Gostaria de finalizar meu pedido:\n${cart.map((item) => {
			const subtotal = parseCartPrice(item.price) * item.quantity
			return `${item.quantity}x ${item.name} — ${formatCurrency(subtotal)} (${item.price} cada)`
		}).join('\n')}\n\nTotal: ${formatCurrency(total)}`)

		return (
			<div className="store">
				<PublicHeader cartCount={cartCount} />
				<main className="cart-page">
					<div className="page-heading"><p className="eyebrow">Sua seleção</p><h1>Carrinho</h1></div>
					<div className="cart-card cart-card-filled">
						<h2>{cartCount ? `${cartCount} produto(s) no carrinho` : 'Seu carrinho está vazio'}</h2>
						{cart.length === 0 ? (
							<>
								<p>Explore nossos produtos e adicione seus favoritos.</p>
								<a className="catalog-secondary" href="#novidades">Continuar comprando</a>
							</>
						) : (
							<>
								<div className="cart-items">
									{cart.map((item) => (
										<article className="cart-item" key={item.id}>
											<img src={item.image} alt={item.name} />
											<div className="cart-item-info"><h3>{item.name}</h3><strong>{item.price}</strong></div>
											<div className="cart-quantity">
												<button type="button" aria-label={`Diminuir quantidade de ${item.name}`} onClick={() => changeQuantity(item.id, item.quantity - 1)}>−</button>
												<span>{item.quantity}</span>
												<button type="button" aria-label={`Aumentar quantidade de ${item.name}`} onClick={() => changeQuantity(item.id, item.quantity + 1)}>+</button>
											</div>
											<button type="button" className="cart-remove" onClick={() => removeFromCart(item.id)}>Remover</button>
										</article>
									))}
								</div>
								<div className="cart-total"><span>Total</span><strong>{formatCurrency(total)}</strong></div>
								<a className="catalog-button" href={`https://wa.me/5571993002557?text=${message}`} target="_blank" rel="noopener noreferrer">Finalizar pelo WhatsApp</a>
								<a className="catalog-secondary" href="#novidades">Continuar comprando</a>
							</>
						)}
					</div>
				</main>
				<PublicFooter />
			</div>
		)
	}

	const categoryNames: Record<string, string> = { vestidos: 'Vestidos', blusas: 'Blusas', roupas: 'Roupas', conjuntos: 'Conjuntos', acessorios: 'Acessórios', sale: 'Promoções' }
	const title = route === 'novidades' ? 'Novidades' : categoryNames[route] || 'Todos os produtos'
	const filtered = route === 'novidades' || route === 'todos'
		? products
		: route === 'sale'
			? products.filter((_, index) => index % 2 === 0)
			: products.filter((product) => product.category.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === (categoryNames[route] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))

	return (
		<div className="store">
			<PublicHeader cartCount={cartCount} />
			<main className="catalog-page">
				<div className="page-heading"><p className="eyebrow">M Encantos Acessórios</p><h1>{title}</h1><p>Peças escolhidas para acompanhar todos os seus momentos.</p></div>
				<div className="catalog-grid">
					{filtered.map((product) => <article className="product-card" key={product.id}><div className="product-image"><img src={product.image} alt={product.name} /><button className="quick-add" onClick={() => addToCart(product)}>Adicionar ao carrinho</button></div><p className="product-category">{product.category}</p><div className="product-info"><h3>{product.name}</h3><strong>{product.price}</strong></div></article>)}
					{filtered.length === 0 && <p className="empty-category">Nenhum produto encontrado nesta categoria.</p>}
				</div>
			</main>
			<PublicFooter />
		</div>
	)
}

export default App
