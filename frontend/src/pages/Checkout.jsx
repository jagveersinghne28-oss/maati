import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { Field } from '../components/Bits'
import { Truck, Lock, Shield, Hammer, Qr, Card, Bank, Cal, Cash, Package, ChevronDown } from '../components/Icons'
import { PromoBox, PROMO_KEY, useQuote } from './Cart'
import { api } from '../lib/api'
import { payWithRazorpay } from '../lib/razorpay'
import { EMAIL_RE, PHONE_RE, PIN_RE, STATES, inr, plural } from '../lib/format'
import { useCart } from '../context/Cart'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'

const METHODS = [
  { id: 'upi', title: 'UPI (GPay, PhonePe, Paytm)', sub: 'Instant verification via UPI ID or QR', Icon: Qr },
  { id: 'card', title: 'Credit / Debit Cards', sub: 'Visa, Mastercard, RuPay, Amex', Icon: Card },
  { id: 'netbanking', title: 'NetBanking', sub: 'HDFC, ICICI, SBI, Axis & 50+ banks', Icon: Bank },
  { id: 'emi', title: 'EMI', sub: 'No-cost EMI available on select cards', Icon: Cal },
  { id: 'cod', title: 'Cash on Delivery (COD)', sub: 'Pay via cash or UPI at your doorstep', Icon: Cash },
]
const empty = { email: '', phone: '', full_name: '', line1: '', line2: '', city: '', state: '', pincode: '' }
const PROMO_ERR = /code|redeemed|expired|Add ₹/

export default function Checkout() {
  const { items, clear } = useCart()
  const { user, name } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState(empty)
  const [errors, setErrors] = useState({})
  const [method, setMethod] = useState('upi')
  const [save, setSave] = useState(true)
  const [pack, setPack] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [addrId, setAddrId] = useState('new')
  const placed = useRef(false)
  const [promo, setPromoState] = useState(() => sessionStorage.getItem(PROMO_KEY) || '')
  const setPromo = (c) => { setPromoState(c); if (c) sessionStorage.setItem(PROMO_KEY, c); else sessionStorage.removeItem(PROMO_KEY) }

  const addresses = useQuery({ queryKey: ['addresses', user?.id], enabled: !!user, queryFn: () => api('/me/addresses') })
  const profile = useQuery({ queryKey: ['me', user?.id], enabled: !!user, queryFn: () => api('/me') })

  useEffect(() => {
    if (!user) return
    setF((cur) => ({ ...cur, email: cur.email || user.email || '', full_name: cur.full_name || profile.data?.full_name || name || '', phone: cur.phone || profile.data?.phone || '' }))
  }, [user, profile.data, name])

  const pick = (id, list = addresses.data) => {
    setAddrId(id)
    const a = list?.find((x) => x.id === id)
    if (a) setF((cur) => ({ ...cur, full_name: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state, pincode: a.pincode }))
    else if (id === 'new') setF((cur) => ({ ...cur, line1: '', line2: '', city: '', state: '', pincode: '' }))
  }
  useEffect(() => {
    const def = addresses.data?.find((a) => a.is_default) || addresses.data?.[0]
    if (def) pick(def.id, addresses.data)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses.data])

  const q = useQuote(promo, method)
  const quote = q.data
  const codBlocked = q.error?.status === 400 && /Cash on delivery/.test(q.error.message)
  const promoErr = q.error?.status === 400 && PROMO_ERR.test(q.error.message) ? q.error.message : ''
  const plain = useQuote(promoErr ? '' : promo, codBlocked ? undefined : method, !!(promoErr || codBlocked))
  const view = promoErr || codBlocked ? plain.data : quote
  useEffect(() => { if (codBlocked && method === 'cod') setMethod('upi') }, [codBlocked, method])

  const set = (k) => (e) => { setF((c) => ({ ...c, [k]: e.target.value })); setErrors((c) => ({ ...c, [k]: undefined })) }
  const inv = (k) => ({ id: k, value: f[k], onChange: set(k), className: 'input', 'aria-invalid': !!errors[k] })

  const validate = () => {
    const e = {}
    if (!EMAIL_RE.test(f.email)) e.email = 'Enter a valid email address'
    if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Enter a valid 10-digit mobile number'
    if (f.full_name.trim().length < 2) e.full_name = "Enter the recipient's full name"
    if (f.line1.trim().length < 3) e.line1 = 'Enter the street address'
    if (f.city.trim().length < 2) e.city = 'Enter the city'
    if (!f.state) e.state = 'Select a state'
    if (!PIN_RE.test(f.pincode.trim())) e.pincode = 'Enter a valid 6-digit PIN'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev) => {
    ev.preventDefault()
    if (busy) return
    setFormError('')
    if (!validate()) { setFormError('Please fix the highlighted fields.'); setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus(), 0); return }
    setBusy(true)
    let orderNo
    const email = f.email.trim()
    try {
      const res = await api('/orders', { method: 'POST', body: {
        items, email, phone: f.phone.trim(), payment_method: method, promo_code: promoErr ? null : promo || null, save_address: save && !!user,
        address: { label: 'Home', full_name: f.full_name.trim(), phone: f.phone.trim(), line1: f.line1.trim(), line2: f.line2.trim() || null, city: f.city.trim(), state: f.state, pincode: f.pincode.trim() },
      } })
      orderNo = res.order_number
      sessionStorage.setItem(`maati.order.${orderNo}`, email.toLowerCase())
      const to = `/order/${orderNo}?email=${encodeURIComponent(email)}`
      if (res.cod) { placed.current = true; clear(); setPromo(''); nav(to, { replace: true }); return }
      const pay = await payWithRazorpay(res.razorpay, { name: f.full_name, email, phone: f.phone, method, description: `Order ${orderNo}` })
      await api('/payments/verify', { method: 'POST', auth: false, body: pay })
      placed.current = true; clear(); setPromo(''); nav(to, { replace: true })
    } catch (err) {
      if (orderNo) {
        toast[err?.dismissed ? 'show' : 'error'](err?.dismissed ? 'Payment not completed - you can finish it from your order page.' : err.message || 'Payment failed')
        nav(`/order/${orderNo}?email=${encodeURIComponent(email)}&pending=1`, { replace: true })
        return
      }
      setFormError(err.message || 'Could not place your order. Please try again.')
    } finally { setBusy(false) }
  }

  if (items.length === 0 && !placed.current) return <Navigate to="/cart" replace />

  return (
    <div className="container">
      <Seo title="Checkout" />
      <ol className="steps" style={{ listStyle: 'none', margin: 0, paddingLeft: 0 }}>
        <li className="on"><i>1</i>Delivery</li><hr /><li><i>2</i>Shipping &amp; Packaging</li><hr /><li><i>3</i>Payment</li>
      </ol>
      <form className="co-grid" onSubmit={submit} noValidate style={{ paddingBottom: 72 }}>
        <div>
          <section className="card co-card" aria-labelledby="co1">
            <span className="step">Step 01</span>
            <h2 id="co1" style={{ display: 'flex', justifyContent: 'space-between' }}>Contact &amp; Delivery Address <Truck size={22} /></h2>
            {!user && <p className="alert alert-info" style={{ fontSize: 13 }}>Checking out as a guest. <Link className="ulink" to="/login" state={{ from: '/checkout' }}>Sign in</Link> to use saved addresses and track orders from your account.</p>}
            <div className="row2">
              <Field label="Email address" htmlFor="email" error={errors.email}><input {...inv('email')} type="email" autoComplete="email" placeholder="ananya.sharma@example.com" /></Field>
              <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint="For WhatsApp transit alerts & kiln dispatch updates"><input {...inv('phone')} type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="+91 98765 43210" /></Field>
            </div>
            {user && addresses.data?.length > 0 && (
              <div className="addr-pick" role="radiogroup" aria-label="Saved addresses">
                {addresses.data.map((a) => (
                  <label key={a.id} className="addr-opt">
                    <input type="radio" name="addr" checked={addrId === a.id} onChange={() => pick(a.id)} />
                    <span><b style={{ color: 'var(--ink)' }}>{a.full_name}</b>{a.is_default && <span className="chip chip-sand" style={{ marginLeft: 8 }}>Default</span>}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</span>
                  </label>
                ))}
                <label className="addr-opt"><input type="radio" name="addr" checked={addrId === 'new'} onChange={() => pick('new')} /><span>Use a new address</span></label>
              </div>
            )}
            <Field label="Full name" htmlFor="full_name" error={errors.full_name}><input {...inv('full_name')} autoComplete="name" placeholder="Ananya Sharma" /></Field>
            <Field label="Street address" htmlFor="line1" error={errors.line1}><input {...inv('line1')} autoComplete="address-line1" placeholder="42, Golf Links Road" /></Field>
            <Field label="Apartment / suite / landmark (optional)" htmlFor="line2"><input {...inv('line2')} autoComplete="address-line2" placeholder="Suite 3B, Near Lodhi Gardens" /></Field>
            <div className="row3">
              <Field label="City" htmlFor="city" error={errors.city}><input {...inv('city')} autoComplete="address-level2" placeholder="New Delhi" /></Field>
              <Field label="State" htmlFor="state" error={errors.state}><select {...inv('state')} autoComplete="address-level1"><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="PIN code" htmlFor="pincode" error={errors.pincode}><input {...inv('pincode')} autoComplete="postal-code" inputMode="numeric" maxLength={6} placeholder="110003" /></Field>
            </div>
            {user && <label className="check"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />Save address for future kiln drops</label>}
          </section>

          <section className="assure-card" aria-label="Packaging">
            <Package size={26} />
            <div style={{ flex: 1 }}>
              <button type="button" onClick={() => setPack((p) => !p)} aria-expanded={pack} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', textAlign: 'left' }}>
                <h3>Transit Assurance &amp; Packaging <span className="chip chip-sand">Free</span></h3><ChevronDown size={18} />
              </button>
              <p>Triple-cushioned honeycomb eco-packaging with 100% shatter-replacement guarantee</p>
              {pack && <p style={{ marginTop: 10 }}>Each vessel is wrapped in biodegradable honeycomb paper, nested in a rigid carton and insured end-to-end. If anything arrives damaged, send us a photo within 48 hours and we'll dispatch a replacement at no cost.</p>}
            </div>
          </section>

          <section className="card co-card" aria-labelledby="co3">
            <span className="step">Step 03</span>
            <h2 id="co3" style={{ display: 'flex', justifyContent: 'space-between' }}>Payment Method <Lock size={20} /></h2>
            <div role="radiogroup" aria-label="Payment method">
              {METHODS.map(({ id, title, sub, Icon }) => {
                const off = id === 'cod' && codBlocked
                return (
                  <label key={id} className={`pm ${off ? 'disabled' : ''}`}>
                    <input type="radio" name="pm" value={id} checked={method === id} disabled={off} onChange={() => setMethod(id)} />
                    <div><b>{title}</b><small>{off ? 'Available on orders up to ₹10,000' : sub}</small></div><Icon size={22} />
                  </label>
                )
              })}
            </div>
            {formError && <div className="alert alert-error" role="alert">{formError}</div>}
            <button className="btn btn-block" disabled={busy || !view} style={{ padding: 20, marginTop: 8 }}>
              {busy ? <><span className="spinner" /> Processing…</> : <>{method === 'cod' ? 'Place order' : 'Complete order'} — {view ? inr(view.total) : '…'} →</>}
            </button>
            <p className="hint center" style={{ marginTop: 12 }}>By placing your order you agree to our <Link className="ulink" to="/terms">Terms of Craft</Link> and <Link className="ulink" to="/privacy">Privacy Policy</Link>.</p>
          </section>
        </div>

        <aside className="card co-card order-col" style={{ position: 'sticky', top: 90 }} aria-label="Your order">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
            <h2 style={{ fontSize: 24, margin: 0 }}>Your Order ({plural(items.reduce((n, i) => n + i.qty, 0), 'item')})</h2><span className="label" style={{ fontSize: 10 }}>Khurja dispatch</span>
          </div>
          {view?.lines.map((l) => (
            <div key={l.slug} className="mini"><Img id={l.images[0]} alt="" sizes="56px" /><div><h4>{l.name}</h4><small>Qty: {l.qty} • {l.glaze.name}</small></div><span className="p">{inr(l.line_total)}</span></div>
          ))}
          {q.isLoading && <div className="skeleton" style={{ height: 120, margin: '16px 0' }} />}
          {q.error && !codBlocked && !promoErr && <p className="alert alert-error" style={{ marginTop: 16 }}>{q.error.message} <Link to="/cart" className="ulink">Review bag</Link></p>}
          <div style={{ marginTop: 18 }}>
            <span className="label">Studio privilege / promo code</span>
            <PromoBox value={promo} applied={view?.promo_code} error={promoErr} onApply={setPromo} />
          </div>
          {view && (
            <div style={{ marginTop: 12 }}>
              <div className="sum-row"><span>Subtotal</span><span>{inr(view.subtotal)}</span></div>
              {view.discount > 0 && <div className="sum-row disc"><span>Discount ({view.promo_code})</span><span>−{inr(view.discount)}</span></div>}
              <div className="sum-row"><span>Insured shipping</span><span className={view.shipping ? '' : 'free'}>{view.shipping ? inr(view.shipping) : 'FREE'}</span></div>
              <div className="sum-row"><span>GST</span><span>Included</span></div>
              <div className="sum-row total"><span>Total</span><b>{inr(view.total)}</b></div>
            </div>
          )}
          <div className="trust3"><div><Lock size={16} />256-bit SSL Encrypted</div><div><Shield size={16} />100% Shatter-Proof Guarantee</div><div><Hammer size={16} />Hand-Thrown in Khurja</div></div>
        </aside>
      </form>
    </div>
  )
}
