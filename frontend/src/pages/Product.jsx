import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import ProductCard from '../components/ProductCard'
import { Stars, Qty, Loading } from '../components/Bits'
import { Heart, Cash, Card, Qr, Cal } from '../components/Icons'
import { api } from '../lib/api'
import { imgSrc, inr, dateFmt } from '../lib/format'
import { useCart } from '../context/Cart'
import { useWishlist } from '../context/Wishlist'
import { useToast } from '../context/Toast'
import { useAuth } from '../context/Auth'
import NotFound from './NotFound'

function Lightbox({ images, index, onClose, onIndex }) {
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length)
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length)
    }
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [index, images.length, onClose, onIndex])
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={onClose}>
      <button className="close" aria-label="Close">×</button>
      {images.length > 1 && <button className="nav-btn" style={{ left: 12 }} aria-label="Previous" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + images.length) % images.length) }}>‹</button>}
      <img src={imgSrc(images[index])} alt="" onClick={(e) => e.stopPropagation()} />
      {images.length > 1 && <button className="nav-btn" style={{ right: 12 }} aria-label="Next" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % images.length) }}>›</button>}
    </div>
  )
}

function ReviewForm({ slug }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const m = useMutation({
    mutationFn: () => api(`/products/${slug}/reviews`, { method: 'POST', body: { rating, title: title || null, body: body || null } }),
    onSuccess: () => { toast.success('Thank you for your review'); qc.invalidateQueries({ queryKey: ['product', slug] }); setTitle(''); setBody('') },
  })
  if (!user) return <p className="muted"><Link className="ulink" to="/login" state={{ from: `/product/${slug}` }}>Sign in</Link> to share your experience with this piece.</p>
  return (
    <form onSubmit={(e) => { e.preventDefault(); m.mutate() }}>
      <h4 style={{ fontFamily: 'var(--sans)', fontWeight: 600, marginBottom: 10 }}>Write a review</h4>
      <div className="field"><label htmlFor="rv-r">Rating</label>
        <select id="rv-r" className="input" value={rating} onChange={(e) => setRating(+e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}</select></div>
      <div className="field"><label htmlFor="rv-t">Headline</label><input id="rv-t" className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor="rv-b">Your thoughts</label><textarea id="rv-b" className="input" maxLength={1500} value={body} onChange={(e) => setBody(e.target.value)} /></div>
      {m.error && <p className="err" role="alert">{m.error.message}</p>}
      <button className="btn btn-sm" disabled={m.isPending}>Submit review</button>
    </form>
  )
}

export default function Product() {
  const { slug } = useParams()
  const nav = useNavigate()
  const { add } = useCart()
  const wish = useWishlist()
  const toast = useToast()
  const [active, setActive] = useState(0)
  const [lb, setLb] = useState(null)
  const [qty, setQty] = useState(1)
  const [stuck, setStuck] = useState(false)
  const buyRef = useRef(null)

  const { data: p, isLoading, error } = useQuery({ queryKey: ['product', slug], queryFn: () => api(`/products/${slug}`, { auth: false }) })
  useEffect(() => { setActive(0); setQty(1) }, [slug])
  useEffect(() => {
    const el = buyRef.current; if (!el) return
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 })
    io.observe(el); return () => io.disconnect()
  }, [p])

  if (isLoading) return <Loading />
  if (error?.status === 404) return <NotFound />
  if (error) return <div className="container section"><p className="alert alert-error">{error.message}</p></div>

  const soldOut = p.stock <= 0
  const liked = wish.has(p.slug)
  const addToBag = (go) => {
    add(p.slug, qty)
    if (go) nav('/checkout')
    else toast.success(`${p.name} added to your bag`, { action: { label: 'View bag', to: '/cart' } })
  }
  const bundleItems = [p, ...p.bundle]
  const bundleTotal = bundleItems.reduce((n, x) => n + x.price, 0)
  const bundleMrp = bundleItems.reduce((n, x) => n + x.mrp, 0)

  return (
    <>
      <Seo title={p.name} description={p.short} />
      <script type="application/ld+json">{JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.short,
        image: p.images.map((i) => `${window.location.origin}${imgSrc(i)}`),
        offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: soldOut ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' },
        aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.review_count },
      })}</script>
      <div className="container">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/shop">Shop All</Link>/<Link to={`/shop?category=${p.category.slug}`}>{p.category.name}</Link>/<span aria-current="page">{p.name}</span></nav>
        <div className="pdp">
          <div className="gallery">
            <div className="gallery-main" onClick={() => setLb(active)} role="button" tabIndex={0} aria-label="Open image viewer" onKeyDown={(e) => e.key === 'Enter' && setLb(active)}>
              <span className="gallery-tag">Hand-thrown in Khurja</span>
              <Img id={p.images[active]} alt={p.name} eager sizes="(max-width: 820px) 100vw, 50vw" />
            </div>
            {p.images.length > 1 && (
              <div className="thumbs">
                {p.images.slice(0, 4).map((id, i) => (
                  <button key={id} onClick={() => setActive(i)} aria-current={i === active} aria-label={`View image ${i + 1}`}><Img id={id} alt="" sizes="120px" /></button>
                ))}
              </div>
            )}
          </div>
          <div className="pdp-info">
            <span className="pdp-batch">Batch #{p.batch?.replace(/\D/g, '') || '14'} • {p.glaze.name}</span>
            <h1>{p.name}</h1>
            <p style={{ fontSize: 17, color: 'var(--ink-2)', margin: 0 }}>{p.short}</p>
            <div className="rating-line"><Stars value={p.rating} /><b style={{ color: 'var(--ink)', fontWeight: 500 }}>{p.rating} / 5</b><a href="#reviews" className="muted">({p.review_count} Collector Reviews)</a></div>
            <div className="pdp-price">
              <span className="price">{inr(p.price)}</span>
              {p.mrp > p.price && <><span className="mrp">{inr(p.mrp)}</span><span className="off">{p.discount_pct}% OFF</span></>}
            </div>
            {soldOut ? <p className="stock-note out">Currently sold out — join the kiln-opening list to hear when it returns.</p>
              : p.stock <= 5 && <p className="stock-note">Only {p.stock} left from this kiln batch</p>}
            <div ref={buyRef}>
              <div className="buy-row">
                <Qty value={qty} onChange={setQty} max={Math.min(10, p.stock || 1)} />
                <button className="btn" disabled={soldOut} onClick={() => addToBag(false)}>Add to bag — {inr(p.price * qty)}</button>
                <button className={`heart ${liked ? 'on' : ''}`} aria-pressed={liked} aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => toast.show(wish.toggle(p.slug) ? 'Saved to your wishlist' : 'Removed from wishlist')}><Heart filled={liked} /></button>
              </div>
              <button className="btn btn-outline btn-block" disabled={soldOut} onClick={() => addToBag(true)}>Buy now</button>
            </div>
            <div className="pay-strip" aria-label="Payment options">
              <span><Cal size={16} /> EMI available</span><span><Cash size={16} /> Cash on delivery</span><span><Card size={16} /> Debit / Credit cards</span><span><Qr size={16} /> UPI</span>
            </div>
            <h2>Highlights of the Product</h2>
            <ul className="ticks">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
            <h2 style={{ borderTop: '1px solid var(--line)', paddingTop: 26 }}>About the Product</h2>
            <p>{p.description}</p>
          </div>
        </div>

        {p.bundle.length > 0 && (
          <section className="bundle" style={{ margin: '72px 0' }} aria-labelledby="fbt">
            <div className="sec-head" style={{ marginBottom: 0 }}><div><span className="eyebrow">Curated pairing</span><h2 id="fbt">Frequently Bought Together</h2></div><span className="chip-sand chip">Complete the table</span></div>
            <div className="bundle-row">
              {bundleItems.map((x, i) => (
                <div key={x.slug} style={{ display: 'contents' }}>
                  {i > 0 && <span className="plus" aria-hidden>+</span>}
                  <Link to={`/product/${x.slug}`} className="bundle-item"><Img id={x.images[0]} alt={x.name} sizes="170px" /><b>{x.name}</b><span className="muted">{inr(x.price)}</span></Link>
                </div>
              ))}
              <div className="bundle-total">
                <small className="muted">Combined bundle price</small>
                <div className="price-row"><span className="price">{inr(bundleTotal)}</span><span className="mrp">{inr(bundleMrp)}</span></div>
                <button className="btn btn-block" style={{ marginTop: 14 }} disabled={bundleItems.some((x) => x.stock <= 0)}
                  onClick={() => { bundleItems.forEach((x) => add(x.slug)); toast.success('Bundle added to your bag', { action: { label: 'View bag', to: '/cart' } }) }}>Add bundle to bag</button>
              </div>
            </div>
          </section>
        )}

        <section style={{ margin: '0 0 72px' }} aria-labelledby="ymal">
          <div className="sec-head"><div><span className="eyebrow">From the Khurja kiln</span><h2 id="ymal">You May Also Like</h2></div><span className="muted" style={{ fontSize: 12 }}>Swipe to explore →</span></div>
          <div className="scroller">{p.related.map((r) => <ProductCard key={r.slug} p={r} />)}</div>
        </section>

        <section id="reviews" className="reviews" style={{ marginBottom: 96 }} aria-labelledby="rev-h">
          <div>
            <h2 id="rev-h" style={{ fontSize: 30 }}>Collector Reviews</h2>
            <div className="price-row" style={{ margin: '12px 0' }}><span className="price" style={{ fontSize: 40 }}>{p.rating}</span><Stars value={p.rating} /></div>
            <p className="muted">Based on {p.review_count} reviews</p>
            <div style={{ marginTop: 28 }}><ReviewForm slug={p.slug} /></div>
          </div>
          <div>
            {p.reviews.length === 0 && <p className="muted">Be the first to review this piece.</p>}
            {p.reviews.map((r, i) => (
              <article key={i} className="review"><Stars value={r.rating} /><h4>{r.title}</h4><p style={{ margin: '4px 0 8px' }}>{r.body}</p><small>{r.author} · {dateFmt(r.created_at, { month: 'short', year: 'numeric' })} · Verified collector</small></article>
            ))}
          </div>
        </section>
      </div>
      {lb !== null && <Lightbox images={p.images} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
      <div className={`sticky-buy ${stuck ? 'show' : ''}`} aria-hidden={!stuck}>
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', color: 'var(--ink)', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</b><span className="price" style={{ fontSize: 15 }}>{inr(p.price)}</span></div>
        <button className="btn btn-sm" disabled={soldOut} onClick={() => addToBag(false)} tabIndex={stuck ? 0 : -1}>Add to bag</button>
      </div>
    </>
  )
}
