import { useEffect, useState } from 'react'
import Admin, { type Product } from './Admin'
import { supabase } from './utils/supabase'
import './App.css'

const initialProducts: Product[] = [
	{
		id: 1,
		name: 'Vestido Encanto',
		category: 'Vestidos',
		price: 'R$ 289,90',
		image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 2,
		name: 'Blusa Serena',
		category: 'Blusas',
		price: 'R$ 129,90',
		image: 'https://images.unsplash.com/photo-1564257577057-0b8f7f7b6f1d?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 3,
		name: 'Conjunto Étoile',
		category: 'Conjuntos',
		price: 'R$ 349,90',
		image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 4,
		name: 'Bolsa Clássica',
		category: 'Acessórios',
		price: 'R$ 219,90',
		image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 5,
		name: 'Colar Pérola',
		category: 'Colares',
		price: 'R$ 89,90',
		image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 6,
		name: 'Brincos Luna',
		category: 'Brincos',
		price: 'R$ 79,90',
		image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 7,
		name: 'Anel Dourado',
		category: 'Anéis',
		price: 'R$ 69,90',
		image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85',
	},
	{
		id: 8,
		name: 'Pulseira Aurora',
		category: 'Pulseiras',
		price: 'R$ 99,90',
		image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85',
	},
]

function Icon({
	name,
}: {
	name: 'search' | 'user' | 'bag' | 'heart' | 'arrow' | 'menu'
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

function App() {
	const [cart, setCart] = useState<CartItem[]>(() => {
		try {
			const saved = localStorage.getItem('mencantos-cart')
			return saved ? JSON.parse(saved) : []
		} catch {
			return []
		}
	})
	const [searchOpen, setSearchOpen] = useState(false)
	const [menuOpen, setMenuOpen] = useState(false)
	const [route, setRoute] = useState(() => window.location.hash.slice(1) || 'inicio')
	const [products, setProducts] = useState<Product[]>(() => {
		try {
			const saved = localStorage.getItem('mencantos-products')
			return saved ? JSON.parse(saved) : initialProducts
		} catch {
			return initialProducts
		}
	})

	useEffect(() => {
		async function loadSupabaseProducts() {
			const { data, error } = await supabase
				.from('products')
				.select('id, name, price, image_url, is_published, categories(name)')
				.eq('is_published', true)

			if (error || !data?.length) return

			const mapped = data.map((product) => {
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
		if (quantity < 1) {
			removeFromCart(productId)
			return
		}
		setCart((current) => current.map((item) => item.id === productId ? { ...item, quantity } : item))
	}

	useEffect(() => {
		const handleRoute = () => setRoute(window.location.hash.slice(1) || 'inicio')
		window.addEventListener('hashchange', handleRoute)
		return () => window.removeEventListener('hashchange', handleRoute)
	}, [])

	useEffect(() => {
		localStorage.setItem('mencantos-products', JSON.stringify(products))
	}, [products])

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
			<div className="announcement">
				Frete grátis para todo o Brasil em compras acima de R$ 299
			</div>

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
						href="#admin"
						aria-label="Área administrativa"
					>
						<Icon name="user" />
					</a>
					<button
						type="button"
						aria-label={`Carrinho com ${cartCount} itens`}
						className="bag-button"
					>
						<Icon name="bag" />
						<span>{cartCount}</span>
					</button>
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
				<p>© 2026 M Encantos Acessórios</p>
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
			<div className="announcement">Frete grátis para todo o Brasil em compras acima de R$ 299</div>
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
					<a href="#conta" aria-label="Minha conta"><Icon name="user" /></a>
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
				<p>© 2026 M Encantos Acessórios</p>
			</footer>
		</>
	)
}

function StorePage({ route, products, cart, cartCount, addToCart, removeFromCart, changeQuantity }: { route: string; products: Product[]; cart: CartItem[]; cartCount: number; addToCart: (product: Product) => void; removeFromCart: (productId: number) => void; changeQuantity: (productId: number, quantity: number) => void }) {
	if (route === 'conta') {
		return <div className="store"><PublicHeader cartCount={cartCount} /><main className="account-page"><form className="account-card"><p className="eyebrow">Minha conta</p><h1>Entre na sua conta</h1><label>E-mail<input type="email" placeholder="seu@email.com" /></label><label>Senha<input type="password" placeholder="Sua senha" /></label><button type="submit">Entrar</button><a href="#conta">Criar uma conta</a></form></main><PublicFooter /></div>
	}

	if (route === 'carrinho') {
		const parsePrice = (price: string) => Number(price.replace('R$ ', '').replace('.', '').replace(',', '.'))
		const total = cart.reduce((sum, item) => sum + parsePrice(item.price) * item.quantity, 0)
		const message = encodeURIComponent(`Olá! Gostaria de finalizar meu pedido:\n${cart.map((item) => `${item.quantity}x ${item.name} - ${item.price}`).join('\n')}\nTotal: R$ ${total.toFixed(2).replace('.', ',')}`)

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
								<div className="cart-total"><span>Total</span><strong>R$ {total.toFixed(2).replace('.', ',')}</strong></div>
								<a className="catalog-button" href={`https://wa.me/5571993002557?text=${message}`} target="_blank" rel="noreferrer">Finalizar pelo WhatsApp</a>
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
