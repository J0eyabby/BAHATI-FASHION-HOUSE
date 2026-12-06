import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown, ArrowLeft, ArrowRight, Check, ChevronDown, Heart, Instagram, Menu, UserRound,
  Minus, Plus, Search, ShoppingBag, Star, X, MessageCircle, MapPin, Mail, Phone,
  Clock, SlidersHorizontal, Trash2, Upload, LogOut, Package,
} from 'lucide-react';
import { categories, colourHex, colourOptions, config, gallery } from './data';

const formatPrice = (amount) => `KES ${Number(amount || 0).toLocaleString('en-KE')}`;
const configuredDeliveryFee = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};
const BusinessContext = createContext(config);
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const imageUrl = (product) => {
  const image = product?.image || 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85';
  return image.startsWith('/uploads/') ? `${API_BASE}${image}` : image;
};

async function request(url, options = {}) {
  const { token, headers = {}, ...fetchOptions } = options;
  const response = await fetch(`${API_BASE}${url}`, {
    ...fetchOptions,
    headers: {
      ...(fetchOptions.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function useProducts() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    request('/api/products')
      .then((items) => { if (active) setProducts(items); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  return { products, setProducts, error, loading, retry: () => setAttempt((current) => current + 1) };
}

function LoadingState({ children = 'Loading…' }) {
  return <div className="loading-state" role="status"><span className="loading-spinner" aria-hidden="true" />{children}</div>;
}

function ProductImage({ product, alt = '', ...props }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [product.image]);
  return <img {...props} src={failed ? '/product-placeholder.svg' : imageUrl(product)} alt={alt || product.name || ''} onError={() => setFailed(true)} />;
}

function ProductColourPreview({ product, colour }) {
  const fill = colourHex(colour);
  const category = product.category.toLowerCase();
  let shape;
  if (category.includes('dress')) {
    shape = <path d="M126 42h68l-10 48 46 220H90l46-220z" />;
  } else if (category.includes('trouser')) {
    shape = <path d="M105 48h110l-9 112 27 150h-65l-10-126-11 126H82l29-150z" />;
  } else if (category.includes('shoe')) {
    shape = <path d="M75 231c26-3 50-17 72-44l40 39c19 18 42 27 62 32 19 5 26 17 26 36v16H78c-26 0-40-18-36-40 3-19 15-35 33-39z" />;
  } else if (category.includes('accessor')) {
    shape = <><path d="M91 125h138l-13 169H104z" /><path d="M130 126c0-40 12-61 30-61s30 21 30 61" fill="none" stroke={fill} strokeWidth="13" /></>;
  } else {
    shape = <path d="m105 53 34-17 21 23 21-23 34 17 43 47-33 29-20-19v199H115V110l-20 19-33-29z" />;
  }
  return <div className="variant-artwork" role="img" aria-label={`Illustrative ${colour} colour preview for ${product.name}`}>
    <svg viewBox="0 0 320 400" aria-hidden="true">
      <circle cx="160" cy="170" r="118" fill="#ebe5da" />
      <ellipse cx="160" cy="330" rx="90" ry="12" fill="#d9d2c7" />
      <g fill={fill} stroke="rgba(37,35,31,.2)" strokeWidth="2" strokeLinejoin="round">{shape}</g>
      <path d="M140 47v48m40-48v48" stroke="rgba(255,255,255,.55)" strokeWidth="3" />
    </svg>
    <span className="variant-artwork-caption">{colour} colour preview · illustrative</span>
  </div>;
}

function ProductArtwork({ product, colour = '', alt = '', ...props }) {
  const variantImage = colour && product.colourImages?.[colour];
  if (colour && !variantImage) return <ProductColourPreview product={product} colour={colour} />;
  return <ProductImage product={variantImage ? { ...product, image: variantImage } : product} alt={alt} {...props} />;
}

function Brand({ light = false }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} aria-label="Bahati Fashion House home">
    <span className="brand-lockup"><span className="brand-monogram" aria-hidden="true">B</span><span><span className="brand-name">BAHATI</span><span className="brand-sub">FASHION HOUSE</span></span></span>
  </Link>;
}

function Header({ cartCount, onCart }) {
  const business = useContext(BusinessContext);
  const [open, setOpen] = useState(false);
  const links = [['Home', '/'], ['Shop', '/shop'], ['About Us', '/about'], ['Gallery', '/gallery'], ['Reviews', '/reviews'], ['Contact', '/contact'], ['FAQ', '/faq']];
  return <header className="site-header">
    <div className="announcement-bar">{business.slogan} <span>·</span> KITALE, KENYA</div>
    <div className="container header-inner">
      <Brand />
      <nav className={`main-nav ${open ? 'nav-open' : ''}`} aria-label="Main navigation">
        {links.map(([label, href]) => <NavLink key={href} to={href} onClick={() => setOpen(false)}>{label}</NavLink>)}
      </nav>
      <div className="header-actions">
        <Link to="/shop" className="icon-button search-link" aria-label="Search products"><Search size={19} /></Link>
        <Link to="/account" className="icon-button" aria-label="Customer account"><UserRound size={18} /></Link>
        <button className="icon-button cart-trigger" onClick={onCart} aria-label={`Open shopping bag, ${cartCount} items`}>
          <ShoppingBag size={19} /><span className="cart-count">{cartCount}</span>
        </button>
        <button className="mobile-menu icon-button" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>
    </div>
  </header>;
}

function Footer() {
  const business = useContext(BusinessContext);
  return <footer className="site-footer">
    <div className="container footer-main">
      <div className="footer-brand"><Brand light /><p>{business.slogan}</p><a className="social-link" href={business.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18} /></a></div>
      <div><h4>Explore</h4><Link to="/shop">Shop all</Link><Link to="/shop?category=Men%27s%20Wear">Men's fashion</Link><Link to="/shop?category=Women%27s%20Wear">Women's fashion</Link><Link to="/about">Our story</Link><Link to="/gallery">Gallery</Link></div>
      <div><h4>Customer care</h4><Link to="/contact">Contact us</Link><Link to="/reviews">Reviews</Link><Link to="/faq">FAQs</Link><Link to="/delivery">Delivery information</Link><Link to="/returns">Returns and refunds</Link><a href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp us</a></div>
      <div><h4>Visit or write</h4><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.mapQuery || business.address)}`} target="_blank" rel="noopener noreferrer">{business.address}</a><a href={`mailto:${business.email}`}>{business.email}</a><a href={`tel:${business.phone}`}>{business.phone}</a></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} BAHATI FASHION HOUSE · {business.slogan}</span><span>Sample products and prices are for demonstration; please confirm availability.</span><span><Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></span></div>
  </footer>;
}

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search]);
  return null;
}

function ProductCard({ product, onAdd }) {
  const navigate = useNavigate();
  const soldOut = product.stockQuantity === 0;
  const requiresSelection = Boolean(product.sizes?.length || product.colours?.length);
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bahati-wishlist') || '[]').includes(product.id); }
    catch { return false; }
  });
  const [saveError, setSaveError] = useState('');
  const toggleSaved = async () => {
    const next = !saved;
    setSaveError('');
    try {
      const ids = JSON.parse(localStorage.getItem('bahati-wishlist') || '[]');
      const updated = next ? [...new Set([...ids, product.id])] : ids.filter((id) => id !== product.id);
      const token = localStorage.getItem('bahati-customer-token');
      if (token) await request(`/api/customer/wishlist/${product.id}`, { method: next ? 'PUT' : 'DELETE', token });
      localStorage.setItem('bahati-wishlist', JSON.stringify(updated));
      setSaved(next);
    } catch (error) {
      setSaveError(error.message);
    }
  };
  const addOrChooseOptions = () => {
    if (requiresSelection) navigate(`/product/${product.id}`);
    else onAdd(product);
  };
  return <article className="product-card">
    <div className="product-image-wrap">
      <Link to={`/product/${product.id}`} className="product-image-link" aria-label={`View ${product.name}`}>
        <ProductImage product={product} loading="lazy" />
      </Link>
      {product.isSample && <span className="sample-pill">Sample</span>}
      {soldOut && <span className="sold-out-pill">Out of stock</span>}
      <button className={`wishlist-button ${saved ? 'is-saved' : ''}`} onClick={toggleSaved} aria-label={saved ? 'Remove from saved items' : 'Save item'}><Heart size={17} fill={saved ? 'currentColor' : 'none'} /></button>
      {saveError && <span className="wishlist-error" role="status">{saveError}</span>}
      <button className="quick-add" onClick={addOrChooseOptions} disabled={soldOut}><Plus size={16} /> {soldOut ? 'Out of stock' : requiresSelection ? 'Choose options' : 'Quick add'}</button>
    </div>
    <div className="product-info">
      <span className="eyebrow">{product.category}</span>
      <Link to={`/product/${product.id}`} className="product-name">{product.name}</Link>
      <small className="product-variants">{product.sizes?.length ? `Sizes ${product.sizes.join(', ')}` : ''}{product.sizes?.length && product.colours?.length ? ' · ' : ''}{product.colours?.length ? product.colours.join(', ') : ''}</small>
      <div className="product-meta"><span>{formatPrice(product.price)}</span><button onClick={addOrChooseOptions} disabled={soldOut} aria-label={requiresSelection ? `Choose options for ${product.name}` : `Add ${product.name} to bag`}><ShoppingBag size={17} /></button></div>
    </div>
  </article>;
}

function SectionHeading({ eyebrow, title, copy, link, linkLabel = 'Explore all' }) {
  return <div className="section-heading">
    <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{copy && <p>{copy}</p>}</div>
    {link && <Link className="text-link" to={link}>{linkLabel}<ArrowRight size={16} /></Link>}
  </div>;
}

function Home({ products, loading, error, retry, addToCart }) {
  const business = useContext(BusinessContext);
  const featured = products.slice(0, 4);
  const cats = [
    { name: "Women's Wear", img: 'photo-1483985988355-763728e1935b' },
    { name: "Men's Wear", img: 'photo-1617137968427-85924c800a22' },
    { name: "Children's Fashion", img: 'photo-1503919005314-30d93d07d823' },
  ];
  return <>
    <section className="hero">
      <div className="hero-image" />
      <div className="container hero-content">
        <span className="hero-kicker"><span /> {business.slogan}</span>
        <h1>STYLE THAT<br /><em>DEFINES YOU.</em></h1>
        <p>Discover timeless fashion, exceptional quality, and styles that express your personality.</p>
        <div className="hero-buttons"><Link to="/shop" className="button button-gold">SHOP NOW <ArrowRight size={17} /></Link><Link to="/contact" className="button button-outline-light">CONTACT US</Link></div>
        <span className="hero-note">CURATED WITH CARE · WORN WITH CONFIDENCE</span>
      </div>
      <a className="scroll-cue" href="#featured"><ArrowDown size={16} /> SCROLL TO DISCOVER</a>
      <span className="hero-side-note">KITale · KENYA</span>
    </section>
    <section className="trust-strip"><div className="container trust-inner"><span>Thoughtful style</span><i /><span>Everyday quality</span><i /><span>Made for your moments</span></div></section>
    <section id="featured" className="section container">
      <SectionHeading eyebrow="THE EDIT" title="Pieces to live in" copy="Considered essentials and standout pieces, chosen to make getting dressed feel like you." link="/shop" />
      {loading ? <LoadingState>Loading the collection…</LoadingState> : products.length ? <div className="product-grid">{featured.map((p) => <ProductCard key={p.id} product={p} onAdd={addToCart} />)}</div> : <div className="inline-notice" role="alert">{error || 'No products are available yet.'} <button className="text-link" onClick={retry}>Try again</button></div>}
    </section>
    <section className="section category-section">
      <div className="container"><SectionHeading eyebrow="FIND YOUR FIT" title="A world of style" link="/shop" linkLabel="Shop the edit" />
        <div className="category-grid">{cats.map((c, i) => <Link key={c.name} to={`/shop?category=${encodeURIComponent(c.name)}`} className={`category-tile category-${i}`}><img src={`https://images.unsplash.com/${c.img}?auto=format&fit=crop&w=1000&q=85`} alt="" loading="lazy" /><span className="category-overlay" /><span className="category-label"><small>THE COLLECTION</small><strong>{c.name}</strong><ArrowRight size={18} /></span></Link>)}</div>
      </div>
    </section>
    <section className="promo-band"><div className="container promo-inner"><span className="eyebrow">THE BAHATI PROMISE</span><h2>Wear what feels<br /><em>like you.</em></h2><p>Personal style isn't about following the moment. It's about making it your own.</p><Link to="/about" className="button button-dark">GET TO KNOW US <ArrowRight size={17} /></Link></div><div className="promo-image" /></section>
    <section className="section container testimonial-section"><span className="eyebrow">KIND WORDS</span><h2>Style is better<br /><em>when it feels personal.</em></h2><div className="testimonial-card"><div className="stars">{[1,2,3,4,5].map((n) => <Star key={n} size={15} fill="currentColor" />)}</div><blockquote>“Beautiful pieces and such a lovely experience. I found something that feels completely me.”</blockquote><span>— Demonstration review</span><small>Sample review shown for illustration only</small></div><Link to="/reviews" className="text-link">READ CUSTOMER REVIEWS <ArrowRight size={16} /></Link></section>
    <section className="instagram-band"><div className="container instagram-heading"><div><span className="eyebrow">FOLLOW ALONG</span><h2>Find us on <em>Instagram.</em></h2></div><a className="text-link" href={business.instagram} target="_blank" rel="noreferrer">@j0ey_ab.by <Instagram size={16} /></a></div><div className="container instagram-grid">{gallery.slice(0, 4).map((item) => <a href={business.instagram} target="_blank" rel="noreferrer" key={item.title}><img src={`https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=500&q=80`} alt={item.title} loading="lazy" /></a>)}</div></section>
    <Newsletter />
  </>;
}

function Newsletter() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setMessage('');
    setSending(true);
    try {
      const result = await request('/api/newsletter', { method: 'POST', body: JSON.stringify({ email, consent }) });
      setMessage(result.message);
      setEmail('');
      setConsent(false);
    } catch (submitError) { setError(submitError.message); }
    finally { setSending(false); }
  };
  return <section className="newsletter"><div className="container newsletter-inner"><div><span className="eyebrow">A NOTE FROM BAHATI</span><h2>Good things, <em>in your inbox.</em></h2><p>New arrivals, thoughtful edits, and a little inspiration. No noise.</p></div><form onSubmit={submit} className="newsletter-form"><label className="sr-only" htmlFor="newsletter-email">Your email address</label><input id="newsletter-email" type="email" placeholder="Your email address" value={email} onChange={(e) => setEmail(e.target.value)} required /><button className="button button-dark" type="submit" disabled={sending}>{sending ? 'SENDING…' : 'SIGN ME UP'} <ArrowRight size={16} /></button><label className="newsletter-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required /> I agree to receive occasional email updates.</label>{message && <small role="status">{message}</small>}{error && <small className="error-message" role="alert">{error}</small>}</form></div></section>;
}

function Shop({ products, error, loading, retry, addToCart }) {
  const { search: locationSearch } = useLocation();
  const requestedCategory = new URLSearchParams(locationSearch).get('category') || 'All';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(requestedCategory);
  const [sort, setSort] = useState('featured');
  const [size, setSize] = useState('All');
  const [selectedColours, setSelectedColours] = useState([]);
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 24;
  useEffect(() => { setCategory(requestedCategory); }, [requestedCategory]);
  useEffect(() => { setPage(1); }, [category, query, sort, size, selectedColours, minimum, maximum]);
  const shopCategories = useMemo(() => [...new Set([...categories, ...products.map((product) => product.category)])], [products]);
  const sizes = useMemo(() => [...new Set(products.flatMap((product) => product.sizes || []))].sort(), [products]);
  const colours = useMemo(() => [...new Set([...colourOptions.map((option) => option.name), ...products.flatMap((product) => product.colours || [])])], [products]);
  const filtered = useMemo(() => products.filter((p) =>
    (category === 'All' || p.category === category)
    && (size === 'All' || p.sizes?.includes(size))
    && (!selectedColours.length || p.colours?.some((item) => selectedColours.includes(item)))
    && (!minimum || p.price >= Number(minimum))
    && (!maximum || p.price <= Number(maximum))
    && `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
  ).sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0), [products, category, query, sort, size, selectedColours, minimum, maximum]);
  const pageCount = Math.ceil(filtered.length / pageSize);
  const visibleProducts = filtered.slice((page - 1) * pageSize, page * pageSize);
  const toggleColour = (value) => setSelectedColours((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  return <main className="page-main">
    <div className="page-hero page-hero-shop"><div className="container"><span className="eyebrow">DRESS YOUR WAY</span><h1>The collection</h1><p>Wearable favourites, thoughtful details, and pieces for wherever life takes you.</p></div></div>
    <div className="container shop-layout">
      <aside className="shop-sidebar"><span className="eyebrow">CATEGORIES</span><button className={category === 'All' ? 'active' : ''} onClick={() => setCategory('All')}>All pieces</button>{shopCategories.map((c) => <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</aside>
      <div className="shop-content"><div className="shop-toolbar"><span>{filtered.length} pieces <span className="muted">· sample catalogue</span></span><div className="shop-controls"><label className="search-field"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pieces..." aria-label="Search products" /></label><label className="sort-field"><SlidersHorizontal size={16} /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><ChevronDown size={15} /></label></div></div><div className="catalog-filters"><label>SIZE<select value={size} onChange={(e) => setSize(e.target.value)}><option>All</option>{sizes.map((item) => <option key={item}>{item}</option>)}</select></label><label>MIN KES<input type="number" min="0" value={minimum} onChange={(e) => setMinimum(e.target.value)} /></label><label>MAX KES<input type="number" min="0" value={maximum} onChange={(e) => setMaximum(e.target.value)} /></label><button className="filter-reset" onClick={() => { setSize('All'); setSelectedColours([]); setMinimum(''); setMaximum(''); setQuery(''); setCategory('All'); }}>CLEAR FILTERS</button><fieldset className="colour-filter"><legend>COLOUR <span>{selectedColours.length ? `· ${selectedColours.length} selected` : ''}</span></legend><div className="colour-filter-options">{colours.map((item) => <button type="button" key={item} className={selectedColours.includes(item) ? 'selected' : ''} aria-pressed={selectedColours.includes(item)} onClick={() => toggleColour(item)}><span className="colour-swatch" style={{ backgroundColor: colourHex(item) }} aria-hidden="true" />{item}</button>)}</div></fieldset></div>
        {loading ? <LoadingState>Loading products…</LoadingState> : error ? <div className="inline-notice" role="alert">{error} <button className="text-link" onClick={retry}>Try again</button></div> : filtered.length ? <><div className="product-grid shop-product-grid">{visibleProducts.map((p) => <ProductCard key={p.id} product={p} onAdd={addToCart} />)}</div>{pageCount > 1 && <nav className="catalog-pagination" aria-label="Product pages"><button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button><div>{Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => <button type="button" key={pageNumber} className={page === pageNumber ? 'current' : ''} aria-current={page === pageNumber ? 'page' : undefined} onClick={() => setPage(pageNumber)}>{pageNumber}</button>)}</div><span>Page {page} of {pageCount}</span><button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>Next</button></nav>}</> : <div className="empty-state"><ShoppingBag size={30} /><h3>No pieces found</h3><p>Try a different search or category.</p><button className="text-link" onClick={() => { setQuery(''); setCategory('All'); setSize('All'); setSelectedColours([]); setMinimum(''); setMaximum(''); }}>Clear filters <ArrowRight size={16} /></button></div>}
      </div>
    </div>
  </main>;
}

function ProductDetail({ products, loading, error, retry, addToCart }) {
  const business = useContext(BusinessContext);
  const { id } = useParams();
  const product = products.find((p) => p.id === Number(id));
  const [size, setSize] = useState('');
  const [colour, setColour] = useState('');
  const [added, setAdded] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  if (loading) return <main className="container detail-page"><LoadingState>Loading product details…</LoadingState></main>;
  if (error) return <main className="container empty-state detail-missing" role="alert"><h2>We couldn’t load this product.</h2><p>{error}</p><button className="button button-dark" onClick={retry}>TRY AGAIN</button></main>;
  if (!product) return <main className="container empty-state detail-missing"><h2>That piece could not be found.</h2><Link to="/shop" className="button button-dark">BACK TO THE SHOP</Link></main>;
  const soldOut = product.stockQuantity === 0;
  const recommendations = [
    ...products.filter((item) => item.id !== product.id && item.category === product.category && item.stockQuantity !== 0),
    ...products.filter((item) => item.id !== product.id && item.category !== product.category && item.stockQuantity !== 0),
  ].slice(0, 4);
  const validateSelection = (action) => {
    if (product.sizes?.length && !size) {
      setSelectionError(`Choose a size before ${action}.`);
      return false;
    }
    if (product.colours?.length && !colour) {
      setSelectionError(`Choose a colour before ${action}.`);
      return false;
    }
    setSelectionError('');
    return true;
  };
  const buyNow = () => {
    if (soldOut) return;
    if (!validateSelection('ordering')) return;
    const message = `Hello BAHATI FASHION HOUSE!\n\nI am interested in:\n${product.name}\nQuantity: 1\n${size ? `Size: ${size}\n` : ''}${colour ? `Colour: ${colour}\n` : ''}Sample price: ${formatPrice(product.price)}\n\nPlease confirm availability, final price, and delivery details.`;
    window.open(`https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };
  return <main className="container detail-page">
    <Link to="/shop" className="back-link"><ArrowLeft size={16} /> Back to the collection</Link>
    <div className="detail-grid"><div className="detail-image"><ProductArtwork product={product} colour={colour} /><span className="sample-pill">Demonstration product</span></div>
      <div className="detail-copy"><span className="eyebrow">{product.category}</span><h1>{product.name}</h1><strong className="detail-price">{formatPrice(product.price)}</strong><p className={`stock-status${soldOut ? ' is-sold-out' : ''}`} role="status">{product.stockQuantity === null ? 'Availability confirmed on order' : soldOut ? 'Currently out of stock' : `${product.stockQuantity} in stock`}</p><p>{product.description}</p><p className="placeholder-disclaimer">Sample catalogue item. Confirm current stock, price, and details with the business before ordering.</p>
        {!!product.sizes?.length && <fieldset className="choice-group"><legend>Choose a size <span>{size && `· ${size}`}</span></legend><div>{product.sizes.map((s) => <button key={s} onClick={() => setSize(s)} className={size === s ? 'chosen' : ''}>{s}</button>)}</div></fieldset>}
        {!!product.colours?.length && <fieldset className="choice-group"><legend>Colour <span>{colour && `· ${colour}`}</span></legend><div className="product-colour-options">{product.colours.map((c) => <button type="button" key={c} onClick={() => { setColour(c); setSelectionError(''); }} className={`colour-option ${colour === c ? 'chosen' : ''}`} aria-label={`Choose ${c}`} aria-pressed={colour === c}><span className="colour-swatch" style={{ backgroundColor: colourHex(c) }} aria-hidden="true" /><span>{c}</span></button>)}</div>{colour && !product.colourImages?.[colour] && <small className="variant-preview-note">Illustrative colour preview; exact item photography can be configured by the store owner.</small>}</fieldset>}
        <button className="button button-dark add-detail-button" disabled={soldOut} onClick={() => { if (!validateSelection('adding to your bag')) return; addToCart(product, size, colour); setAdded(true); window.setTimeout(() => setAdded(false), 1800); }}>{soldOut ? 'OUT OF STOCK' : added ? <><Check size={17} /> ADDED TO BAG</> : <><ShoppingBag size={17} /> ADD TO BAG</>}</button>
        {selectionError && <p className="error-message" role="alert">{selectionError}</p>}
        <button className="button button-outline-dark add-detail-button" disabled={soldOut} onClick={buyNow}><MessageCircle size={17} /> CHECK AVAILABILITY ON WHATSAPP</button>
        <div className="detail-service"><span><Check size={16} /> Availability confirmed on order</span><span><Check size={16} /> Secure payment options coming soon</span></div>
      </div>
      {recommendations.length > 0 && <section className="section product-recommendations"><SectionHeading eyebrow="A FEW MORE TO LOVE" title="You may also like" /><div className="product-grid">{recommendations.map((item) => <ProductCard key={item.id} product={item} onAdd={addToCart} />)}</div></section>}
    </div>
  </main>;
}

function CartDrawer({ open, onClose, cart, updateQuantity, removeItem }) {
  const business = useContext(BusinessContext);
  const [notice, setNotice] = useState('');
  const [ordering, setOrdering] = useState(false);
  useEffect(() => { if (open) document.body.classList.add('drawer-open'); else document.body.classList.remove('drawer-open'); return () => document.body.classList.remove('drawer-open'); }, [open]);
  if (!open) return null;
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderViaWhatsApp = async () => {
    if (!cart.length || ordering) return;
    setOrdering(true);
    const popup = window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    const fallbackLines = cart.map((item) => `${item.name}${item.size ? ` (${item.size})` : ''}${item.colour ? ` - ${item.colour}` : ''}\nQuantity: ${item.quantity}\nSample price: ${formatPrice(item.price)}\nSubtotal: ${formatPrice(item.price * item.quantity)}`);
    const fallbackMessage = `Hello BAHATI FASHION HOUSE!\n\nI would like to check availability for:\n\n${fallbackLines.join('\n\n')}\n\nSample items total: ${formatPrice(total)}\n\nPlease confirm stock, final price, and delivery details.`;
    if (popup) popup.location.href = `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(fallbackMessage)}`;
    else setNotice('Allow pop-ups to open WhatsApp. Your order can still be placed through Checkout.');
    try {
      const savedOrder = await request('/api/orders', { method: 'POST', body: JSON.stringify({ items: cart.map((item) => ({ productId: item.id, quantity: item.quantity, size: item.size, colour: item.colour })) }) });
      const currentLines = savedOrder.items.map((item) => `${item.name}${item.size ? ` (${item.size})` : ''}${item.colour ? ` - ${item.colour}` : ''}\nQuantity: ${item.quantity}\nPrice: ${formatPrice(item.price)}\nSubtotal: ${formatPrice(item.subtotal)}`);
      const currentMessage = `Hello BAHATI FASHION HOUSE!\n\nOrder reference: ${savedOrder.orderNumber}\nI would like to place the following pending order:\n\n${currentLines.join('\n\n')}\n\nItems total: ${formatPrice(savedOrder.subtotal)}\nDelivery and final total: please confirm with me.\n\nPlease confirm availability and delivery details.`;
      if (popup) popup.location.href = `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(currentMessage)}`;
      setNotice(popup ? 'Order recorded as pending and details opened in WhatsApp. The business must confirm availability.' : `Order ${savedOrder.orderNumber} recorded as pending. Pop-ups were blocked; use the WhatsApp contact link and mention this reference.`);
    } catch (error) {
      setNotice(`WhatsApp opened with a sample-price enquiry, but the website could not record it: ${error.message}`);
    } finally {
      setOrdering(false);
    }
  };
  return <div className="drawer-layer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="drawer-header"><div><span className="eyebrow">YOUR SELECTION</span><h2>Your bag <small>({cart.reduce((n, i) => n + i.quantity, 0)})</small></h2></div><button className="icon-button" onClick={onClose} aria-label="Close bag"><X size={21} /></button></div>
      {!cart.length ? <div className="empty-state"><ShoppingBag size={30} /><h3>Your bag is taking a breather</h3><p>Find something that feels like you.</p><Link className="button button-dark" to="/shop" onClick={onClose}>EXPLORE THE COLLECTION</Link></div> : <>
        <div className="cart-items">{cart.map((item) => <div className="cart-item" key={`${item.id}-${item.size}-${item.colour}`}><ProductArtwork product={item} colour={item.colour} alt="" /><div className="cart-item-copy"><Link to={`/product/${item.id}`} onClick={onClose}>{item.name}</Link><small>{item.size} {item.colour && `· ${item.colour}`}</small><strong>{formatPrice(item.price)}</strong><div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => updateQuantity(item, -1)}><Minus size={13} /></button><span>{item.quantity}</span><button aria-label="Increase quantity" onClick={() => updateQuantity(item, 1)}><Plus size={13} /></button></div></div><button className="remove-item" onClick={() => removeItem(item)} aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button></div>)}</div>
        <div className="drawer-summary"><div><span>Estimated total</span><strong>{formatPrice(total)}</strong></div><small>Sample pricing only. Final price and availability are confirmed by the business.</small><Link className="button button-dark checkout-button" to="/checkout" onClick={onClose}>CHECKOUT <ArrowRight size={17} /></Link><button className="button button-gold checkout-button whatsapp-cart-button" onClick={orderViaWhatsApp} disabled={ordering}><MessageCircle size={17} /> {ordering ? 'PREPARING ORDER…' : 'ORDER VIA WHATSAPP'}</button>{notice && <p className="form-message" role="status">{notice}</p>}<button className="continue-shopping" onClick={onClose}>Continue browsing</button></div>
      </>}
    </aside>
  </div>;
}

function About() {
  const values = [['Quality, always', 'We believe the right piece earns its place in your wardrobe.'], ['Personal by nature', 'Style is individual. We want every customer to feel seen and at home.'], ['Care in every detail', 'From the first hello to the final fit, thoughtfulness matters.']];
  return <main className="page-main">
    <section className="page-hero page-hero-about"><div className="container"><span className="eyebrow">A LITTLE ABOUT US</span><h1>Fashion with<br /><em>feeling.</em></h1><p>We believe getting dressed can be a small, meaningful way to show up as yourself.</p></div></section>
    <section className="container story-section"><div className="story-image"><img src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=85" alt="Fashion collection inspiration" loading="lazy" /></div><div className="story-copy"><span className="eyebrow">OUR STORY</span><h2>Style is personal.<br /><em>So are we.</em></h2><p>BAHATI FASHION HOUSE is a family-owned clothing business built around a shared love for style, self-expression, and making people feel good in what they wear.</p><p>Our story is still being written. We bring care and intention to every collection, with a belief that fashion should feel welcoming, wearable, and unmistakably yours.</p><p className="placeholder-disclaimer">This introduction is editable sample copy. Add your family's real story and background before publishing.</p></div></section>
    <section className="mission-band"><div className="container mission-grid"><div><span className="eyebrow">OUR MISSION</span><h2>Make style feel<br /><em>like your own.</em></h2><p>To offer thoughtfully selected fashion and attentive service that help every customer feel confident, comfortable, and entirely themselves.</p></div><div><span className="eyebrow">OUR VISION</span><h2>A wardrobe<br /><em>full of possibility.</em></h2><p>To grow into a trusted fashion destination known for quality, personal connection, and styles made for real life.</p></div></div></section>
    <section className="section container values-section"><SectionHeading eyebrow="WHAT GUIDES US" title="The things we believe" /><div className="value-grid">{values.map(([title, copy], i) => <article key={title}><span>0{i + 1}</span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
  </main>;
}

function Gallery() {
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    const keydown = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  return <main className="page-main"><div className="page-hero page-hero-gallery"><div className="container"><span className="eyebrow">INSPIRATION, GATHERED</span><h1>Our gallery</h1><p>A visual moodboard of the style, colour, and confidence that inspire us.</p></div></div>
    <section className="container gallery-section"><div className="gallery-note"><span className="eyebrow">THE BAHATI MOODBOARD</span><p>Images are illustrative and replaceable. Choose any image to view it larger.</p></div><div className="gallery-grid">{gallery.map((item, i) => <button key={`${item.title}-${i}`} className={`gallery-tile gallery-tile-${i % 4}`} onClick={() => setSelected(item)} aria-label={`Preview ${item.title}`}><img src={`https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=900&q=85`} alt={item.title} loading="lazy" /><span><small>{item.category}</small><strong>{item.title}</strong></span></button>)}</div></section>
    {selected && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image preview" onClick={() => setSelected(null)}><button className="lightbox-close" onClick={() => setSelected(null)} aria-label="Close preview"><X /></button><img src={`https://images.unsplash.com/${selected.image}?auto=format&fit=max&w=1600&q=90`} alt={selected.title} onClick={(e) => e.stopPropagation()} /><div>{selected.title} <small>· {selected.category}</small></div></div>}
  </main>;
}

const demoReviews = [
  { name: 'A happy customer', rating: 5, comment: 'Beautiful pieces and such a lovely experience. I found something that feels completely me.', date: 'Demonstration' },
  { name: 'A returning customer', rating: 5, comment: 'Thoughtful details, a comfortable fit, and a team that made choosing easy.', date: 'Demonstration' },
  { name: 'A style enthusiast', rating: 4, comment: 'A lovely selection for everyday and special moments. Looking forward to visiting again.', date: 'Demonstration' },
];
function Reviews() {
  const [reviews, setReviews] = useState(demoReviews);
  const [form, setForm] = useState({ name: '', rating: '5', comment: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => { request('/api/reviews').then((items) => { if (items.length) setReviews(items.map((r) => ({ ...r, date: new Date(r.created_at).toLocaleDateString() }))); }).catch((loadError) => setError(`Reviews could not be refreshed: ${loadError.message}`)); }, []);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setMessage(''); setSending(true);
    try { const result = await request('/api/reviews', { method: 'POST', body: JSON.stringify({ ...form, rating: Number(form.rating) }) }); setMessage(result.message); setForm({ name: '', rating: '5', comment: '' }); }
    catch (err) { setError(err.message); }
    finally { setSending(false); }
  };
  return <main className="page-main"><div className="page-hero page-hero-reviews"><div className="container"><span className="eyebrow">KIND WORDS, SHARED</span><h1>What customers say</h1><p>Thoughtful style and personal service are always better together.</p></div></div>
    <section className="container reviews-section"><div className="demo-callout">Demonstration reviews below are sample content, not verified customer testimonials.</div><div className="review-grid">{reviews.map((r, i) => <article key={`${r.name}-${i}`} className="review-card"><div className="stars">{Array.from({ length: 5 }, (_, n) => <Star key={n} size={15} fill={n < r.rating ? 'currentColor' : 'none'} />)}</div><blockquote>“{r.comment}”</blockquote><strong>{r.name}</strong><small>{r.date || 'Customer'}</small></article>)}</div>
      <div className="review-form-wrap"><div><span className="eyebrow">SHARE YOUR EXPERIENCE</span><h2>Your words matter.</h2><p>Submissions are held for review before appearing publicly.</p></div><form onSubmit={submit} className="form-grid"><label>Your name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} minLength="2" maxLength="80" required /></label><label>Rating<select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>{[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></label><label className="span-two">Your review<textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} minLength="10" maxLength="1000" rows="4" required /></label><button className="button button-dark" type="submit" disabled={sending}>{sending ? 'SUBMITTING…' : 'SUBMIT REVIEW'} <ArrowRight size={16} /></button>{message && <p className="success-message" role="status">{message}</p>}{error && <p className="error-message" role="alert">{error}</p>}</form></div>
    </section></main>;
}

function Contact() {
  const business = useContext(BusinessContext);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const mapValue = business.mapQuery || business.address;
  const mapLink = /^https:\/\/(?:www\.)?google\.com\/maps/i.test(mapValue)
    ? mapValue
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapValue)}`;
  let mapFrame = `https://www.google.com/maps?q=${encodeURIComponent(mapValue)}&output=embed`;
  if (/^https:\/\/(?:www\.)?google\.com\/maps/i.test(mapValue)) {
    try { const parsed = new URL(mapValue); parsed.searchParams.set('output', 'embed'); mapFrame = parsed.toString(); }
    catch { mapFrame = 'https://www.google.com/maps?q=Kitale%2C%20Kenya&output=embed'; }
  }
  const submit = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    setSending(true);
    try { const result = await request('/api/contact', { method: 'POST', body: JSON.stringify(form) }); setMessage(result.message); setForm({ name: '', email: '', phone: '', subject: '', message: '' }); }
    catch (err) { setError(err.message); }
    finally { setSending(false); }
  };
  return <main className="page-main"><div className="page-hero page-hero-contact"><div className="container"><span className="eyebrow">WE'D LOVE TO HEAR FROM YOU</span><h1>Let's talk style.</h1><p>Questions, a special request, or just want to say hello? We're here.</p></div></div>
    <section className="container contact-layout"><div className="contact-details"><span className="eyebrow">GET IN TOUCH</span><h2>Here for<br /><em>the conversation.</em></h2><p>Reach out and a member of our team will be happy to help. Email delivery is not yet configured; messages are safely recorded in this website.</p>
      <a href={`mailto:${business.email}`} className="contact-detail"><Mail /><span><small>EMAIL</small>{business.email}</span></a><a href={`tel:${business.phone}`} className="contact-detail"><Phone /><span><small>CALL US</small>{business.phone}</span></a><a href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noreferrer" className="contact-detail"><MessageCircle /><span><small>WHATSAPP</small>Chat with our team</span></a><a href={business.instagram} target="_blank" rel="noreferrer" className="contact-detail"><Instagram /><span><small>INSTAGRAM</small>@j0ey_ab.by</span></a><div className="contact-detail"><Clock /><span><small>OPENING HOURS</small>{business.hours}</span></div>
    </div><form className="contact-form" onSubmit={submit}><div className="form-grid"><label>Your name<input autoComplete="name" minLength="2" maxLength="100" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Email address<input type="email" autoComplete="email" maxLength="200" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Phone number <span className="muted">(optional)</span><input type="tel" autoComplete="tel" maxLength="40" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label><label>Subject<input minLength="2" maxLength="150" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label><label className="span-two">Your message<textarea minLength="10" maxLength="3000" rows="5" required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label><button className="button button-dark" type="submit" disabled={sending}>{sending ? 'SENDING…' : 'SEND YOUR MESSAGE'} <ArrowRight size={16} /></button>{message && <p className="success-message" role="status">{message}</p>}{error && <p className="error-message" role="alert">{error}</p>}</div></form></section>
    <section className="container location-section"><div><span className="eyebrow">FIND US</span><h2>Come say <em>hello.</em></h2><p><MapPin size={17} />{business.address}</p><p className="placeholder-disclaimer">The map displays a city-level location only until the owner adds the exact shop pin in business settings.</p><a className="text-link" href={mapLink} target="_blank" rel="noreferrer">GET DIRECTIONS <ArrowRight size={16} /></a></div><div className="map-frame"><iframe title="Map to Bahati Fashion House, Kitale, Kenya" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={mapFrame} /><span>Location shown: {business.address}. Update the map pin in owner dashboard settings.</span></div></section>
  </main>;
}

const kenyaCounties = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay',
  'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii',
  'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera',
  'Marsabit', 'Meru', 'Migori', 'Mombasa', "Murang'a", 'Nairobi', 'Nakuru', 'Nandi',
  'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta',
  'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga',
  'Wajir', 'West Pokot',
];

function Checkout({ cart, clearCart }) {
  const business = useContext(BusinessContext);
  const [form, setForm] = useState({ customerName: '', customerPhone: '', customerEmail: '', county: 'Trans Nzoia', town: 'Kitale', deliveryAddress: '', deliveryInstructions: '' });
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const token = localStorage.getItem('bahati-customer-token');
    if (token) request('/api/customer/me', { token }).then((customer) => {
      setForm((current) => ({ ...current, customerName: customer.name, customerPhone: customer.phone, customerEmail: customer.email }));
    }).catch(() => localStorage.removeItem('bahati-customer-token'));
  }, []);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const submit = async (event) => {
    event.preventDefault();
    if (!cart.length) return;
    setError('');
    setSending(true);
    const popup = window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    try {
      const token = localStorage.getItem('bahati-customer-token');
      const savedOrder = await request('/api/orders', {
        method: 'POST',
        ...(token ? { token } : {}),
        body: JSON.stringify({
          ...form,
          paymentMethod: 'whatsapp',
          items: cart.map((item) => ({ productId: item.id, quantity: item.quantity, size: item.size, colour: item.colour })),
        }),
      });
      setOrder(savedOrder);
      const lines = cart.map((item) => `${item.name}${item.size ? ` · Size ${item.size}` : ''}${item.colour ? ` · ${item.colour}` : ''}\nQty: ${item.quantity} · ${formatPrice(item.price)} each · Subtotal ${formatPrice(item.price * item.quantity)}`);
      const message = `Hello BAHATI FASHION HOUSE!\n\nOrder reference: ${savedOrder.orderNumber}\nName: ${form.customerName}\nPhone: ${form.customerPhone}\nEmail: ${form.customerEmail}\nDelivery: ${form.deliveryAddress}, ${form.town}, ${form.county}\nInstructions: ${form.deliveryInstructions || 'None'}\n\n${lines.join('\n\n')}\n\nItems: ${formatPrice(savedOrder.subtotal)}\nDelivery charge: ${formatPrice(savedOrder.deliveryFee)}\nTotal: ${formatPrice(savedOrder.total)}\n\nPlease confirm availability, delivery, and payment details. This order is pending confirmation.`;
      const whatsappUrl = `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`;
      if (popup) popup.location.href = whatsappUrl;
      setOrder({ ...savedOrder, whatsappUrl });
      clearCart();
    } catch (requestError) {
      if (popup) popup.close();
      setError(requestError.message);
    } finally { setSending(false); }
  };
  if (order) return <main className="container checkout-page"><div className="checkout-success"><span className="success-icon"><Check size={25} /></span><span className="eyebrow">ORDER RECEIVED</span><h1>Thank you, {form.customerName.split(' ')[0]}.</h1><p>Your order <strong>{order.orderNumber}</strong> is recorded as <strong>pending</strong>. It is not confirmed until the team verifies availability and delivery with you.</p><div className="checkout-total"><span>Order total (delivery included)</span><strong>{formatPrice(order.total)}</strong></div><a className="button button-gold" href={order.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={17} /> CONTINUE IN WHATSAPP</a><p className="placeholder-disclaimer">No payment has been taken. Confirm payment instructions directly with the business.</p><Link className="text-link" to="/account">VIEW YOUR ACCOUNT ORDERS <ArrowRight size={16} /></Link></div></main>;
  if (!cart.length) return <main className="container empty-state checkout-page"><ShoppingBag size={30} /><h1>Your bag is empty.</h1><p>Add something from the collection before checking out.</p><Link to="/shop" className="button button-dark">EXPLORE THE COLLECTION</Link></main>;
  const deliveryFee = configuredDeliveryFee(business.deliveryFeeKes);
  return <main className="container checkout-page"><div className="checkout-title"><span className="eyebrow">ALMOST YOURS</span><h1>Delivery details</h1><p>Share where to deliver. The team will confirm stock, delivery charges, and payment by WhatsApp.</p></div><div className="checkout-layout"><form className="checkout-form" onSubmit={submit}><div className="form-grid"><label>Full name<input autoComplete="name" minLength="2" maxLength="100" required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} /></label><label>Phone number<input type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" pattern="(\+?254|0)(1|7)[0-9]{8}" title="Enter a valid Kenyan mobile number" required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} /></label><label className="span-two">Email address<input type="email" autoComplete="email" maxLength="200" required value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} /></label><label>County<select required value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}>{kenyaCounties.map((county) => <option key={county}>{county}</option>)}</select></label><label>Town<input autoComplete="address-level2" minLength="2" maxLength="100" required value={form.town} onChange={(e) => setForm({ ...form, town: e.target.value })} /></label><label className="span-two">Physical delivery address<input autoComplete="street-address" minLength="5" maxLength="500" required value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} /></label><label className="span-two">Delivery instructions <span className="muted">(optional)</span><textarea rows="3" maxLength="500" value={form.deliveryInstructions} onChange={(e) => setForm({ ...form, deliveryInstructions: e.target.value })} /></label><div className="span-two payment-note"><strong>Payment: confirm via WhatsApp</strong><span>M-Pesa STK Push and card payments are not connected. Do not send money until the business confirms the order and official payment instructions.</span></div>{error && <p className="error-message span-two" role="alert">{error}</p>}<button className="button button-gold" disabled={sending}>{sending ? 'SAVING ORDER...' : 'PLACE ORDER VIA WHATSAPP'} <MessageCircle size={17} /></button></div></form><aside className="checkout-summary"><span className="eyebrow">YOUR ORDER</span>{cart.map((item) => <div className="checkout-line" key={`${item.id}-${item.size}-${item.colour}`}><ProductArtwork product={item} colour={item.colour} alt="" /><span><strong>{item.name}</strong><small>{item.size} {item.colour && `· ${item.colour}`} · Qty {item.quantity}</small></span><b>{formatPrice(item.price * item.quantity)}</b></div>)}<div className="checkout-total"><span>Items subtotal</span><strong>{formatPrice(subtotal)}</strong></div>{deliveryFee === null ? <small className="placeholder-disclaimer">A delivery charge has not been configured. Contact the business before placing a delivery order.</small> : <><div className="checkout-total"><span>Delivery charge</span><strong>{formatPrice(deliveryFee)}</strong></div><div className="checkout-total"><span>Order total</span><strong>{formatPrice(subtotal + deliveryFee)}</strong></div><small className="placeholder-disclaimer">The order remains pending until the business confirms stock and delivery details.</small></>}</aside></div></main>;
}

function Account({ products, addToCart }) {
  const [token, setToken] = useState(localStorage.getItem('bahati-customer-token') || '');
  const [mode, setMode] = useState('login');
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('bahati-customer-token')));
  const [sending, setSending] = useState(false);
  const loadAccount = async (authToken) => {
    setLoading(true);
    try {
      const [customer, customerOrders, remoteWishlist, catalogue] = await Promise.all([
        request('/api/customer/me', { token: authToken }),
        request('/api/customer/orders', { token: authToken }),
        request('/api/customer/wishlist', { token: authToken }),
        request('/api/products'),
      ]);
      let localIds = [];
      try { localIds = JSON.parse(localStorage.getItem('bahati-wishlist') || '[]').filter(Number.isSafeInteger); }
      catch { localStorage.removeItem('bahati-wishlist'); }
      const remoteIds = new Set(remoteWishlist.map((product) => product.id));
      const currentProducts = new Map(catalogue.map((product) => [product.id, product]));
      const validLocalIds = [...new Set(localIds)].filter((id) => currentProducts.has(id));
      const unsyncedIds = validLocalIds.filter((id) => !remoteIds.has(id));
      const syncResults = await Promise.allSettled(unsyncedIds.map((id) => request(`/api/customer/wishlist/${id}`, { method: 'PUT', token: authToken })));
      const failedIds = unsyncedIds.filter((id, index) => syncResults[index].status === 'rejected');
      const savedProducts = unsyncedIds.some((id) => !failedIds.includes(id))
        ? await request('/api/customer/wishlist', { token: authToken })
        : remoteWishlist;
      const savedById = new Map(savedProducts.map((product) => [product.id, product]));
      failedIds.forEach((id) => savedById.set(id, currentProducts.get(id)));
      setProfile(customer);
      setOrders(customerOrders);
      setWishlist([...savedById.values()]);
      localStorage.setItem('bahati-wishlist', JSON.stringify([...savedById.keys()]));
      setNotice(failedIds.length ? 'Some saved items could not sync. They remain saved on this device; try refreshing later.' : '');
      setError('');
    } catch (loadError) {
      setError(loadError.message);
      if (loadError.message.includes('session has expired')) { localStorage.removeItem('bahati-customer-token'); setToken(''); }
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { if (token) loadAccount(token); }, [token]);
  const submit = async (event) => {
    event.preventDefault();
    setError(''); setNotice('');
    setSending(true);
    try {
      const endpoint = mode === 'register' ? '/api/customer/register' : '/api/customer/login';
      const result = await request(endpoint, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('bahati-customer-token', result.token);
      setLoading(true);
      setToken(result.token);
      setProfile(result.customer);
      setNotice(mode === 'register' ? 'Your account is ready.' : 'Welcome back.');
    } catch (submitError) { setError(submitError.message); }
    finally { setSending(false); }
  };
  const signOut = () => { localStorage.removeItem('bahati-customer-token'); setToken(''); setProfile(null); setOrders([]); setWishlist([]); };
  const removeSaved = async (id) => {
    try {
      await request(`/api/customer/wishlist/${id}`, { method: 'DELETE', token });
      setWishlist((current) => current.filter((product) => product.id !== id));
      localStorage.setItem('bahati-wishlist', JSON.stringify(wishlist.filter((product) => product.id !== id).map((product) => product.id)));
    } catch (removeError) { setError(removeError.message); }
  };
  if (!token) return <main className="container account-page"><div className="account-login-panel"><Brand /><span className="eyebrow">YOUR BAHATI ACCOUNT</span><h1>{mode === 'register' ? 'Create your account.' : 'Welcome back.'}</h1><p>Save favourite pieces and view orders placed while signed in.</p><form onSubmit={submit} className="form-grid">{mode === 'register' && <><label className="span-two">Full name<input minLength="2" maxLength="100" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="span-two">Kenyan phone number<input type="tel" pattern="(\+?254|0)(1|7)[0-9]{8}" title="Enter a valid Kenyan mobile number" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></>}<label className="span-two">Email<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="span-two">Password<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 10 : 1} maxLength="128" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />{mode === 'register' && <small className="field-hint">Use at least 10 characters.</small>}</label>{error && <p className="error-message span-two" role="alert">{error}</p>}{notice && <p className="success-message span-two" role="status">{notice}</p>}<button className="button button-dark span-two" type="submit" disabled={sending}>{sending ? 'PLEASE WAIT…' : mode === 'register' ? 'CREATE ACCOUNT' : 'SIGN IN'} <ArrowRight size={16} /></button></form><button className="text-link account-mode-toggle" onClick={() => { setError(''); setNotice(''); setMode(mode === 'login' ? 'register' : 'login'); }}>{mode === 'login' ? 'NEW HERE? CREATE AN ACCOUNT' : 'ALREADY HAVE AN ACCOUNT? SIGN IN'}</button><p className="placeholder-disclaimer">Password reset requires verified email delivery and is not enabled yet. Contact the business if you cannot access your account.</p></div></main>;
  if (loading) return <main className="container account-page"><LoadingState>Loading your account…</LoadingState></main>;
  const saved = wishlist;
  return <main className="container account-page"><div className="account-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Hello, {profile?.name || 'there'}.</h1><p>{profile?.email}</p></div><button className="button button-outline-dark" onClick={signOut}><LogOut size={16} /> SIGN OUT</button></div>{error && <p className="error-message" role="alert">{error}</p>}{notice && <p className="success-message" role="status">{notice}</p>}<section className="account-section"><div className="section-heading"><div><span className="eyebrow">YOUR ORDERS</span><h2>Order history</h2></div></div>{orders.length ? <div className="account-orders">{orders.map((order) => <article key={order.id}><div><strong>{order.order_number || `Order #${order.id}`}</strong><span>{new Date(order.created_at).toLocaleDateString()} · {order.status} · payment {order.payment_status}</span></div><p>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</p><b>{formatPrice(order.total)}</b></article>)}</div> : <p className="placeholder-disclaimer">No signed-in orders yet. Guest orders are not linked to this account.</p>}</section><section className="account-section"><div className="section-heading"><div><span className="eyebrow">SAVED FOR LATER</span><h2>Your wishlist</h2></div></div>{saved.length ? <div className="product-grid">{saved.map((product) => <div className="saved-product" key={product.id}><ProductCard product={product} onAdd={addToCart} /><button className="text-link" onClick={() => removeSaved(product.id)}>REMOVE FROM WISHLIST <X size={14} /></button></div>)}</div> : <p className="placeholder-disclaimer">Tap the heart on a product to save it here.</p>}</section></main>;
}

const faqItems = [
  ['Are the products and prices final?', 'No. The catalogue currently contains demonstration products and editable sample KES prices. Please confirm actual stock, price, sizes, and colours with the business before ordering.'],
  ['How do I place an order?', 'Add items to your bag, provide delivery details at checkout, then continue to WhatsApp. The order remains pending until the business confirms availability and delivery.'],
  ['Can I pay by M-Pesa or card online?', 'Online payments are not connected. Do not send payment until the business confirms your order and shares verified payment instructions. The contact phone is not represented as a Till, PayBill, or Daraja shortcode.'],
  ['Where are you located?', 'BAHATI FASHION HOUSE is based in Kitale, Kenya. The map shows a city-level location only; no street address or precise shop pin has been supplied.'],
  ['How much is delivery?', 'Delivery availability and charges depend on your location. A configured delivery charge is shown at checkout; please confirm availability and the applicable fee with the business before paying.'],
  ['How do returns work?', 'A final returns policy is pending confirmation by the business. Please contact the team before ordering if you have questions about fit or exchanges.'],
];

function InformationPage({ kind }) {
  const business = useContext(BusinessContext);
  const pages = {
    faq: { eyebrow: 'HELPFUL ANSWERS', title: 'Frequently asked questions', body: <div className="faq-list">{faqItems.map(([question, answer]) => <details key={question}><summary>{question}<Plus size={16} /></summary><p>{answer}</p></details>)}</div> },
    delivery: { eyebrow: 'CUSTOMER CARE', title: 'Delivery information', body: <><p>We serve customers in Kitale and across Kenya. Delivery availability, courier options, and timing depend on your location and will be confirmed directly before an order is accepted.</p><p>{configuredDeliveryFee(business.deliveryFeeKes) === null ? 'A delivery rate has not been configured. The checkout will remain unavailable for delivery orders until the owner sets a confirmed charge.' : `A delivery charge of ${formatPrice(configuredDeliveryFee(business.deliveryFeeKes))} is currently configured. Confirm delivery availability and the applicable charge with the business before paying.`}</p><p>For a delivery estimate, contact us on <a href={`https://wa.me/${business.whatsapp}`}>WhatsApp</a> with your town and items.</p></> },
    returns: { eyebrow: 'CUSTOMER CARE', title: 'Returns and refunds', body: <><p>The business has not yet supplied a final returns, exchange, or refund policy. We will not invent terms on its behalf.</p><p>Please confirm fit, colour, stock, and return eligibility with the team before paying. Any refund will be handled through the payment method and process confirmed by the business.</p><p><Link to="/contact">Contact the team</Link> with questions before placing an order.</p></> },
    privacy: { eyebrow: 'YOUR INFORMATION', title: 'Privacy policy', body: <><p>This starter website stores customer account details, delivery information, contact messages, order records, and reviews in its application database. Account passwords are stored as salted hashes. Payment card details are not requested or stored.</p><p>Information is used to manage accounts, respond to inquiries, and fulfil orders. Contact form messages are stored for the owner; email forwarding is not configured.</p><p>This draft must be reviewed and completed by the business before launch, including retention periods, hosting providers, access controls, and customer data rights under applicable Kenyan law.</p></> },
    terms: { eyebrow: 'BEFORE YOU ORDER', title: 'Terms and conditions', body: <><p>Catalogue products, images, descriptions, and prices currently include demonstration content and are not an offer of confirmed stock. The business must confirm availability, final price, delivery cost, and payment instructions.</p><p>WhatsApp opening or submitting an order does not constitute order acceptance or payment confirmation. No online payment processing is enabled.</p><p>This draft is not legal advice. The business should review and replace it with its final commercial and consumer terms before launch.</p></> },
  };
  const page = pages[kind];
  return <main className="container info-page"><span className="eyebrow">{page.eyebrow}</span><h1>{page.title}</h1><div className="info-copy">{page.body}</div></main>;
}

function Admin() {
  const navigate = useNavigate();
  const [token, setToken] = useState(localStorage.getItem('bahati-admin-token') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [settings, setSettings] = useState(null);
  const [editing, setEditing] = useState(null);
  const [variantUploadColour, setVariantUploadColour] = useState('');
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState(null);
  const blank = { name: '', category: categories[0], description: '', price: '', image: '', sizes: '', colours: '', colourImages: '{}', stockQuantity: '' };
  const [form, setForm] = useState(blank);
  const loadData = async (authToken = token) => {
    try {
      const [p, o, r, i, s, totals] = await Promise.all(['products', 'orders', 'reviews', 'inquiries', 'business-settings', 'summary'].map((name) => request(`/api/admin/${name}`, { token: authToken })));
      setProducts(p); setOrders(o); setReviews(r); setInquiries(i); setSettings(s); setSummary(totals); setError('');
    } catch (err) { setError(err.message); if (err.message.includes('session has expired')) { localStorage.removeItem('bahati-admin-token'); setToken(''); } }
  };
  useEffect(() => { if (token) loadData(token); }, [token]);
  const login = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const data = await request('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }); localStorage.setItem('bahati-admin-token', data.token); setToken(data.token); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const logout = () => { localStorage.removeItem('bahati-admin-token'); setToken(''); setEmail(''); setPassword(''); navigate('/admin'); };
  const saveProduct = async (e) => {
    e.preventDefault(); setError('');
    let colourImages;
    try { colourImages = JSON.parse(form.colourImages || '{}'); }
    catch { setError('Colour image links must be valid JSON, such as {"Black":"/uploads/black.jpg"}.'); return; }
    if (!colourImages || Array.isArray(colourImages) || typeof colourImages !== 'object') {
      setError('Colour image links must be a JSON object mapping colour names to image URLs.');
      return;
    }
    setBusy(true);
    const payload = { ...form, price: Number(form.price), stockQuantity: form.stockQuantity === '' ? null : Number(form.stockQuantity), sizes: form.sizes.split(',').map((x) => x.trim()).filter(Boolean), colours: form.colours.split(',').map((x) => x.trim()).filter(Boolean), colourImages };
    try {
      await request(editing ? `/api/admin/products/${editing}` : '/api/admin/products', { method: editing ? 'PUT' : 'POST', token, body: JSON.stringify(payload) });
      setForm(blank); setEditing(null); setVariantUploadColour(''); await loadData();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const editProduct = (p) => { setEditing(p.id); setForm({ name: p.name, category: p.category, description: p.description, price: p.price, image: p.image, sizes: p.sizes.join(', '), colours: p.colours.join(', '), colourImages: JSON.stringify(p.colourImages || {}, null, 2), stockQuantity: p.stockQuantity === null ? '' : String(p.stockQuantity) }); setVariantUploadColour(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const deleteProduct = async (p) => { if (!window.confirm(`Delete "${p.name}"?`)) return; try { await request(`/api/admin/products/${p.id}`, { method: 'DELETE', token }); await loadData(); } catch (err) { setError(err.message); } };
  const uploadImage = async (file, targetColour = '') => {
    if (!file) return;
    let colourImages = {};
    if (targetColour) {
      if (!form.colours.split(',').map((item) => item.trim()).includes(targetColour)) {
        setError('Add the selected colour to the Colours field before uploading its image.');
        return;
      }
      try { colourImages = JSON.parse(form.colourImages || '{}'); }
      catch { setError('Fix the colour image links JSON before uploading another variant image.'); return; }
      if (!colourImages || Array.isArray(colourImages) || typeof colourImages !== 'object') {
        setError('Colour image links must be a JSON object before uploading a variant image.');
        return;
      }
    }
    const body = new FormData(); body.append('image', file);
    try {
      const result = await request('/api/admin/upload', { method: 'POST', token, body, headers: {} });
      if (targetColour) setForm((current) => ({ ...current, colourImages: JSON.stringify({ ...colourImages, [targetColour]: result.image }, null, 2) }));
      else setForm((current) => ({ ...current, image: result.image }));
    }
    catch (err) { setError(err.message); }
  };
  const setReviewApproval = async (id, approved) => { try { await request(`/api/admin/reviews/${id}`, { method: 'PATCH', token, body: JSON.stringify({ approved }) }); await loadData(); } catch (err) { setError(err.message); } };
  const setOrderStatus = async (id, status) => { try { await request(`/api/admin/orders/${id}`, { method: 'PATCH', token, body: JSON.stringify({ status }) }); await loadData(); } catch (err) { setError(err.message); } };
  const saveSettings = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const saved = await request('/api/admin/business-settings', { method: 'PUT', token, body: JSON.stringify(settings) });
      setSettings(saved);
      window.dispatchEvent(new CustomEvent('bahati:business-settings', { detail: saved }));
      setNotice('Business settings saved.');
    } catch (saveError) { setError(saveError.message); }
  };
  const [notice, setNotice] = useState('');
  if (!token) return <main className="admin-login"><form onSubmit={login}><Brand /><span className="eyebrow">OWNER ACCESS</span><h1>Welcome back.</h1><p>Sign in with the administrator credentials set in your server environment.</p><label>Email address<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>{error && <p className="error-message" role="alert">{error}</p>}<button className="button button-dark" disabled={busy}>{busy ? 'SIGNING IN...' : 'SIGN IN'} <ArrowRight size={16} /></button><Link to="/" className="back-link"><ArrowLeft size={16} /> Back to website</Link></form></main>;
  const tabs = [['products', 'Products', Package, products.length], ['orders', 'Orders', ShoppingBag, orders.length], ['reviews', 'Reviews', Star, reviews.length], ['inquiries', 'Messages', Mail, inquiries.length], ['settings', 'Business settings', SlidersHorizontal, null]];
  return <main className="admin-page"><div className="admin-shell"><aside className="admin-sidebar"><Brand /><span className="eyebrow">STORE MANAGEMENT</span>{tabs.map(([key, title, Icon, count]) => <button className={tab === key ? 'selected' : ''} key={key} onClick={() => setTab(key)}><Icon size={17} />{title}<span>{count}</span></button>)}<button className="admin-logout" onClick={logout}><LogOut size={17} /> Sign out</button></aside>
    <section className="admin-content"><div className="admin-topbar"><div><span className="eyebrow">BAHATI FASHION HOUSE</span><h1>{tabs.find((item) => item[0] === tab)?.[1]}</h1></div><Link to="/" className="text-link">VIEW STORE <ArrowRight size={16} /></Link></div>
      {error && <div className="inline-notice" role="alert">{error}</div>}
      {notice && <div className="success-message" role="status">{notice}</div>}
      {tab === 'products' && <>
        <form className="admin-product-form" onSubmit={saveProduct}>
          <div className="admin-form-heading">
            <h2>{editing ? 'Edit product' : 'Add a product'}</h2>
            {editing && <button type="button" className="text-link" onClick={() => { setEditing(null); setForm(blank); setVariantUploadColour(''); }}>Cancel edit <X size={15} /></button>}
          </div>
          <div className="form-grid">
            <label>Product name<input minLength="2" maxLength="100" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Category<input list="bahati-categories" minLength="2" maxLength="60" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /><datalist id="bahati-categories">{[...new Set([...categories, ...products.map((product) => product.category)])].map((c) => <option key={c} value={c} />)}</datalist><small className="field-hint">Choose an existing category or type a new one.</small></label>
            <label>Price (KES)<input type="number" min="1" max="10000000" step="1" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <label>Available stock<input type="number" min="0" max="1000000" step="1" value={form.stockQuantity} placeholder="Not tracked" onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} /><small className="field-hint">Blank means untracked; 0 marks sold out. Counts are total units across variants.</small></label>
            <label>Image URL<input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="https://... or upload below" /></label>
            <label>Description<input minLength="5" maxLength="500" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label>Sizes <span className="muted">(comma separated)</span><input value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} placeholder="S, M, L" /></label>
            <label>Colours <span className="muted">(comma separated)</span><input value={form.colours} onChange={(e) => setForm({ ...form, colours: e.target.value })} placeholder="Black, Sand" /></label>
            <label className="span-two">Colour image links <span className="muted">(JSON, optional)</span><textarea rows="4" value={form.colourImages} onChange={(e) => setForm({ ...form, colourImages: e.target.value })} placeholder={'{"Black":"/uploads/black.jpg","White":"/uploads/white.jpg"}'} /><small className="field-hint">Use exact colour names from the Colours field. Colour-specific uploads below automatically fill this map. Unmapped colours show an illustrative preview.</small></label>
            <label className="upload-field">Upload product image<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => uploadImage(e.target.files?.[0])} /><span><Upload size={15} /> JPEG, PNG or WebP up to 5 MB</span></label>
            <label className="upload-field span-two">Upload colour-specific image<select value={variantUploadColour} onChange={(e) => setVariantUploadColour(e.target.value)}><option value="">Choose a colour</option>{form.colours.split(',').map((item) => item.trim()).filter(Boolean).map((item) => <option key={item}>{item}</option>)}</select><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!variantUploadColour} onChange={(e) => uploadImage(e.target.files?.[0], variantUploadColour)} /><span><Upload size={15} /> Select a listed colour first; its mapping is saved automatically.</span></label>
          </div>
          <button className="button button-dark" disabled={busy}>{editing ? 'SAVE CHANGES' : 'ADD PRODUCT'} <Plus size={16} /></button>
        </form>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Available stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{products.map((p) => <tr key={p.id}><td><div className="admin-product-name"><ProductImage product={p} alt="" /><strong>{p.name}</strong></div></td><td>{p.category}</td><td>{formatPrice(p.price)}</td><td>{p.stockQuantity === null ? 'Not tracked' : p.stockQuantity === 0 ? 'Out of stock' : p.stockQuantity}</td><td><span className={p.isSample ? 'status-sample' : 'status-live'}>{p.isSample ? 'Sample' : 'Live'}</span></td><td><button className="admin-action" onClick={() => editProduct(p)}>Edit</button><button className="admin-action danger" onClick={() => deleteProduct(p)}>Delete</button></td></tr>)}</tbody></table></div></>}
      {tab === 'orders' && <><section className="admin-sales-summary" aria-label="Sales summary"><article><span>Orders received</span><strong>{summary?.orderCount ?? '—'}</strong></article><article><span>Pending confirmation</span><strong>{summary?.pendingOrderCount ?? '—'}</strong></article><article><span>Verified paid sales</span><strong>{formatPrice(summary?.verifiedRevenueKes || 0)}</strong><small>{summary?.paidOrderCount || 0} paid orders</small></article><p>Only server-verified payment statuses count as paid. Online payments are currently disabled.</p></section><div className="admin-panel">{orders.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Items</th><th>Total</th><th>Date</th><th>Status</th><th>Payment</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>{order.order_number || `#${order.id}`}</td><td>{order.customer_name || 'WhatsApp enquiry'}<br />{order.customer_phone}<br />{order.customer_email}</td><td>{[order.delivery_address, order.town, order.county].filter(Boolean).join(', ') || 'Confirm with customer'}</td><td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</td><td>{formatPrice(order.total)}</td><td>{new Date(order.created_at).toLocaleDateString()}</td><td><select value={order.status} onChange={(e) => setOrderStatus(order.id, e.target.value)}>{['pending','confirmed','shipped','completed','cancelled'].map((s) => <option key={s}>{s}</option>)}</select></td><td>{order.payment_status || 'unpaid'}</td></tr>)}</tbody></table></div> : <div className="empty-state"><ShoppingBag /><h3>No orders recorded yet</h3><p>WhatsApp checkout orders are saved here for follow-up.</p></div>}</div></>}
      {tab === 'reviews' && <div className="admin-panel">{reviews.length ? reviews.map((r) => <article className="admin-review" key={r.id}><div><strong>{r.name}</strong><span>{r.rating} / 5 stars · {new Date(r.created_at).toLocaleDateString()}</span></div><p>{r.comment}</p><span className={r.approved ? 'status-live' : 'status-sample'}>{r.approved ? 'Published' : 'Awaiting approval'}</span><div className="review-actions"><button className="admin-action" onClick={() => setReviewApproval(r.id, !r.approved)}>{r.approved ? 'Unpublish' : 'Approve'}</button></div></article>) : <div className="empty-state"><Star /><h3>No reviews yet</h3></div>}</div>}
      {tab === 'inquiries' && <div className="admin-panel">{inquiries.length ? inquiries.map((i) => <article className="admin-inquiry" key={i.id}><div><strong>{i.subject}</strong><span>{i.name} · {i.email} · {i.phone || 'No phone'} · {new Date(i.created_at).toLocaleString()}</span></div><p>{i.message}</p><a className="text-link" href={`mailto:${i.email}?subject=${encodeURIComponent(`Re: ${i.subject}`)}`}>REPLY BY EMAIL <ArrowRight size={15} /></a></article>) : <div className="empty-state"><Mail /><h3>No messages yet</h3><p>Contact form submissions are recorded here.</p></div>}</div>}
      {tab === 'settings' && settings && <form className="admin-product-form business-settings-form" onSubmit={saveSettings}><span className="eyebrow">PUBLIC BUSINESS INFORMATION</span><h2>Store details and delivery</h2><p className="placeholder-disclaimer">The map setting accepts a Kitale city location or an owner-supplied Google Maps pin URL. Never enter private payment credentials here.</p><div className="form-grid"><label>Business name<input required maxLength="100" value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></label><label>Phone<input required maxLength="30" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} /></label><label>WhatsApp number <span className="muted">(digits only, international)</span><input required pattern="[0-9]{10,15}" value={settings.whatsapp} onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })} /></label><label>Business email<input type="email" required maxLength="200" value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} /></label><label>Instagram profile<input type="url" required maxLength="300" value={settings.instagram} onChange={(e) => setSettings({ ...settings, instagram: e.target.value })} /></label><label>Location display<input required maxLength="200" value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label><label className="span-two">Map search or precise Google Maps pin URL<input required maxLength="300" value={settings.mapQuery} onChange={(e) => setSettings({ ...settings, mapQuery: e.target.value })} /><small className="field-hint">Currently city-level Kitale, Kenya; precise location is optional.</small></label><label>Opening hours<input required maxLength="200" value={settings.hours} onChange={(e) => setSettings({ ...settings, hours: e.target.value })} /></label><label>Delivery charge (KES)<input type="number" min="0" max="100000" step="0.01" value={settings.deliveryFeeKes} placeholder="Not set" onChange={(e) => setSettings({ ...settings, deliveryFeeKes: e.target.value })} /><small className="field-hint">Required for delivery checkout. Set a confirmed rate, not a guess.</small></label></div><button className="button button-dark" type="submit">SAVE BUSINESS SETTINGS <Check size={16} /></button></form>}
    </section></div></main>;
}

function App() {
  const { products, error, loading, retry } = useProducts();
  const location = useLocation();
  const [business, setBusiness] = useState(config);
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('bahati-cart') || '[]'); } catch { return []; } });
  const [cartOpen, setCartOpen] = useState(window.location.hash === '#cart');
  useEffect(() => { localStorage.setItem('bahati-cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => {
    const updateBusiness = (settings) => setBusiness((current) => ({ ...current, ...settings }));
    request('/api/business-settings').then(updateBusiness).catch((loadError) => console.error('Unable to load public business settings:', loadError));
    const onSettingsChange = (event) => updateBusiness(event.detail);
    window.addEventListener('bahati:business-settings', onSettingsChange);
    return () => window.removeEventListener('bahati:business-settings', onSettingsChange);
  }, []);
  useEffect(() => {
    const titles = {
      '/': ['Bahati Fashion House | Style that defines you', 'Discover timeless fashion, exceptional quality, and styles that express your personality.'],
      '/shop': ['Shop the collection | Bahati Fashion House', 'Explore sample clothing, footwear, and accessories from Bahati Fashion House.'],
      '/about': ['Our story | Bahati Fashion House', 'Learn about the values and vision behind Bahati Fashion House.'],
      '/gallery': ['Fashion gallery | Bahati Fashion House', 'Explore fashion inspiration and the Bahati Fashion House moodboard.'],
      '/reviews': ['Customer reviews | Bahati Fashion House', 'Read demonstration reviews and share feedback with Bahati Fashion House.'],
      '/contact': ['Contact us | Bahati Fashion House', 'Contact Bahati Fashion House about products, orders, or styling questions.'],
      '/account': ['Your account | Bahati Fashion House', 'Sign in to save favourite products and review your account orders.'],
      '/checkout': ['Checkout | Bahati Fashion House', 'Enter delivery details and place a pending order with Bahati Fashion House.'],
      '/faq': ['FAQs | Bahati Fashion House Kitale', 'Answers about ordering, delivery, payments, and sample products at Bahati Fashion House in Kitale, Kenya.'],
      '/delivery': ['Delivery information | Bahati Fashion House', 'Delivery availability and charges are confirmed for Kitale and other Kenyan towns.'],
      '/returns': ['Returns and refunds | Bahati Fashion House', 'Read current return and refund information for Bahati Fashion House.'],
      '/privacy': ['Privacy policy | Bahati Fashion House', 'Learn how the Bahati Fashion House website handles customer information.'],
      '/terms': ['Terms and conditions | Bahati Fashion House', 'Website and ordering terms for Bahati Fashion House.'],
      '/admin': ['Owner dashboard | Bahati Fashion House', 'Secure Bahati Fashion House product and order management.'],
    };
    const [title, description] = titles[location.pathname] || (location.pathname.startsWith('/product/')
      ? ['Product details | Bahati Fashion House', 'See product details, sample prices, sizes, and colour options.']
      : ['Page not found | Bahati Fashion House', 'The requested page could not be found.']);
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [location.pathname]);
  useEffect(() => { if (window.location.hash === '#cart') { setCartOpen(true); window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`); } }, []);
  const addToCart = (product, size = '', colour = '') => setCart((items) => {
    const key = `${product.id}-${size}-${colour}`;
    const found = items.find((item) => `${item.id}-${item.size}-${item.colour}` === key);
    return found ? items.map((item) => `${item.id}-${item.size}-${item.colour}` === key ? { ...item, quantity: item.quantity + 1 } : item) : [...items, { ...product, size, colour, quantity: 1 }];
  });
  const updateQuantity = (target, delta) => setCart((items) => items.map((item) => item.id === target.id && item.size === target.size && item.colour === target.colour ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item));
  const removeItem = (target) => setCart((items) => items.filter((item) => !(item.id === target.id && item.size === target.size && item.colour === target.colour)));
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  return <BusinessContext.Provider value={business}>
    <ScrollToTop />
    <Header cartCount={cartCount} onCart={() => setCartOpen(true)} />
    <Routes>
      <Route path="/" element={<Home products={products} loading={loading} error={error} retry={retry} addToCart={addToCart} />} />
      <Route path="/shop" element={<Shop products={products} error={error} loading={loading} retry={retry} addToCart={addToCart} />} />
      <Route path="/product/:id" element={<ProductDetail products={products} loading={loading} error={error} retry={retry} addToCart={addToCart} />} />
      <Route path="/checkout" element={<Checkout cart={cart} clearCart={() => setCart([])} />} />
      <Route path="/account" element={<Account products={products} addToCart={addToCart} />} />
      <Route path="/about" element={<About />} />
      <Route path="/gallery" element={<Gallery />} />
      <Route path="/reviews" element={<Reviews />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/faq" element={<InformationPage kind="faq" />} />
      <Route path="/delivery" element={<InformationPage kind="delivery" />} />
      <Route path="/returns" element={<InformationPage kind="returns" />} />
      <Route path="/privacy" element={<InformationPage kind="privacy" />} />
      <Route path="/terms" element={<InformationPage kind="terms" />} />
      <Route path="*" element={<main className="container empty-state not-found"><h1>We couldn't find that page.</h1><Link to="/" className="button button-dark">BACK HOME</Link></main>} />
    </Routes>
    <Footer />
    <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} updateQuantity={updateQuantity} removeItem={removeItem} />
    <a className="whatsapp-float" href={`https://wa.me/${business.whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat with Bahati Fashion House on WhatsApp"><MessageCircle size={23} /><span>Chat with us</span></a>
  </BusinessContext.Provider>;
}

export default App;
