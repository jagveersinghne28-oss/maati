import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { Qty } from '../components/Bits'
import { Trash, Truck, Shield, Arrow } from '../components/Icons'
import { api } from '../lib/api'
import { inr } from '../lib/format'
import { useCart } from '../context/Cart'
import { useToast } from '../context/Toast'

export const PROMO_KEY = 'maati.promo'

export function useQuote(promo, method, enabled = true) {
  const { items } = useCart()
  return useQuery({
    queryKey: ['quote', items, promo, method], enabled: enabled && items.length > 0, staleTime: 15_000, retry: false,
    queryFn: () => api('/cart/quote', { method: 'POST', auth: false, body: { items, promo_code: promo || null, payment_method: method || null } }),
  })
}

export function PromoBox({ value, onApply, applied, error }) {
  const [v, setV] = useState(value || '')
  return (
    <div>
      <div className="promo">
        <input className="input" placeholder="Enter Guild or Promo Code" value={v} onChange={(e) => setV(e.target.value.toUpperCase())} aria-label="Promo code" maxLength={40} />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => onApply(v.trim())}>{applied ? 'Update' : 'Apply'}</button>
      </div>
      {error && <p className="err">{error}</p>}
      {applied && <p className="disc" style={{ fontSize: 12, margin: '2px 0 0' }}>✓ {applied} applied <button type="button" className="ulink" onClick={() => { setV(''); onApply('') }}>Remove</button></p>}
    </div>
  )
}

export default function Cart() {
  const { items, setQty, remove, add, clear } = useCart()
  const toast = useToast()
  const nav = useNavigate()
  const [promo, setPromoState] = useState(() => sessionStorage.getItem(PROMO_KEY) || '')
  const setPromo = (c) => { setPromoState(c); c ? sessionStorage.setItem(PROMO_KEY, c) : sessionStorage.removeItem(PROMO_KEY) }
  const q = useQuote(promo)
  const pairs = useQuery({ queryKey: ['pairs'], queryFn: () => api('/products', { auth: false, params: { featured: true, limit: 12 } }), staleTime: 300_000 })

  // if the promo is invalid, fall back to a no-promo quote so the bag still renders
  const promoErr = q.error?.status === 400 && /code|redeemed|expired|Add ₹/.test(q.error.message) ? q.error.message : ''
  const plain = useQuote('', undefined, !!promoErr)
  const data = promoErr ? plain.data : q.data
  const hardErr = !promoErr && q.error

  if (items.length === 0) {
    return (
      <div className="container section center">
        <Seo title="Your Shopping Bag" />
        <span className="eyebrow">Shopping bag</span><h1 style={{ fontSize: 44 }}>Your bag is empty</h1>
        <p className="lede" style={{ margin: '14px auto 28px' }}>Pieces you add will wait here, wrapped in imagination.</p>
        <Link to="/shop" className="btn">Browse the collection</Link>
      </div>
    )
  }
  const lines = data?.lines || []
  const pct = data ? Math.min(100, ((data.subtotal - data.discount) / data.free_shipping_threshold) * 100) : 0
  const suggestions = (pairs.data?.items || []).filter((p) => !items.some((i) => i.slug === p.slug)).slice(0, 2)

  return (
    <div className="container">
      <Seo title="Your Shopping Bag" />
      <nav className="crumbs" aria-label="Breadcrumb" style={{ textTransform: 'uppercase', letterSpacing: '.1em', fontSize: 10 }}><Link to="/">Home</Link>›<span>Shopping bag</span></nav>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--line)', paddingBottom: 14 }}>
        <h1 style={{ fontSize: 40 }}>Your Shopping Bag <small style={{ fontFamily: 'var(--sans)', fontSize: 14, color: 'var(--muted)' }}>({items.reduce((n, i) => n + i.qty, 0)} {items.reduce((n, i) => n + i.qty, 0) === 1 ? "item" : "items"})</small></h1>
        <Link to="/shop" className="link" style={{ border: 0, textDecoration: 'underline' }}>Continue browsing</Link>
      </div>
      {hardErr && (
        <div className="alert alert-error" style={{ marginTop: 20 }}>{hardErr.message}{' '}
          <button className="ulink" onClick={() => { clear(); toast.show('Bag cleared') }}>Clear bag</button></div>
      )}
      <div className="cart-grid" style={{ marginTop: 8, paddingBottom: 72 }}>
        <div>
          {data && (
            <div className="ship-bar">
              <div className="top"><span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Truck size={18} />{data.amount_to_free_shipping === 0 ? "You've unlocked Complimentary Insured Shipping across India!" : `Add ${inr(data.amount_to_free_shipping)} more for complimentary insured shipping`}</span>{data.amount_to_free_shipping === 0 && <span className="chip-sand chip">Unlocked</span>}</div>
              <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${pct}%` }} /></div>
            </div>
          )}
          {q.isLoading && items.map((i) => <div key={i.slug} className="skeleton" style={{ height: 164, marginBottom: 14 }} />)}
          {lines.map((l) => (
            <article key={l.slug} className="line">
              <Link to={`/product/${l.slug}`}><Img id={l.images[0]} alt={l.name} sizes="112px" /></Link>
              <div>
                <div className="line-top">
                  <div><span className="chip chip-sand">{l.batch ? `Batch #${l.batch}` : 'Limited kiln run'}</span><h3><Link to={`/product/${l.slug}`}>{l.name}</Link></h3><span className="muted" style={{ fontSize: 12 }}>{l.capacity ? `${l.capacity} • ` : ''}{l.glaze.name}</span></div>
                  <button className="icon-btn" aria-label={`Remove ${l.name}`} onClick={() => remove(l.slug)}><Trash size={18} /></button>
                </div>
                <div className="line-foot"><Qty value={l.qty} max={Math.min(10, l.stock)} onChange={(n) => setQty(l.slug, n)} /><span className="price" style={{ fontSize: 20 }}>{inr(l.line_total)}</span></div>
              </div>
            </article>
          ))}
          {suggestions.length > 0 && (
            <section style={{ marginTop: 40 }} aria-labelledby="pair-h">
              <div className="sec-head" style={{ marginBottom: 16 }}><h2 id="pair-h" style={{ fontSize: 24 }}>Frequently Paired Together</h2><span className="eyebrow" style={{ margin: 0 }}>Curated add-ons</span></div>
              <div className="pair">{suggestions.map((s) => (
                <div key={s.slug} className="pair-item"><Img id={s.images[0]} alt={s.name} sizes="64px" /><div><b>{s.name}</b><span className="muted">{inr(s.price)}</span><br /><button className="btn btn-outline btn-sm" style={{ marginTop: 6, padding: '6px 14px' }} onClick={() => { add(s.slug); toast.success('Added to your bag') }}>+ Add</button></div></div>
              ))}</div>
            </section>
          )}
        </div>
        <aside className="card summary" aria-label="Order summary">
          <h2>Order Summary</h2>
          <span className="label">Guild or promo code</span>
          <PromoBox value={promo} applied={data?.promo_code} error={promoErr} onApply={setPromo} />
          {data && (
            <div style={{ marginTop: 14 }}>
              <div className="sum-row"><span>Subtotal</span><span>{inr(data.subtotal)}</span></div>
              {data.discount > 0 && <div className="sum-row disc"><span>Discount ({data.promo_code})</span><span>−{inr(data.discount)}</span></div>}
              <div className="sum-row"><span>Insured Shatter-Proof Shipping</span><span className={data.shipping ? '' : 'free'}>{data.shipping ? inr(data.shipping) : 'FREE'}</span></div>
              <div className="sum-row"><span>Estimated GST</span><span>Included</span></div>
              <div className="sum-row total"><span>Total</span><b>{inr(data.total)}</b></div>
            </div>
          )}
          <button className="btn btn-block" style={{ marginTop: 20 }} disabled={!data} onClick={() => nav('/checkout')}>Proceed to Checkout <Arrow size={16} /></button>
          <div className="pay-chips"><span>UPI</span><span>Cards</span><span>NetBanking</span><span>COD</span></div>
          <div className="assure"><Shield size={16} /> 100% Shatter-Proof Transit Guarantee</div>
        </aside>
      </div>
    </div>
  )
}
