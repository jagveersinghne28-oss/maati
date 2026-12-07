import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { Check, Shield, Hammer, Award } from '../components/Icons'
import { Loading } from '../components/Bits'
import { api } from '../lib/api'
import { payWithRazorpay } from '../lib/razorpay'
import { dateFmt, inr, plural } from '../lib/format'
import { useToast } from '../context/Toast'

const PM = { upi: 'UPI', card: 'Credit / Debit Card', netbanking: 'NetBanking', emi: 'EMI', cod: 'Cash on Delivery' }

export default function Order() {
  const { number } = useParams()
  const [sp] = useSearchParams()
  const email = sp.get('email') || sessionStorage.getItem(`maati.order.${number}`) || ''
  const qc = useQueryClient()
  const toast = useToast()
  const [paying, setPaying] = useState(false)
  const { data: o, isLoading, error } = useQuery({
    queryKey: ['order', number, email], retry: false,
    queryFn: () => api(`/orders/${number}`, { params: { email } }),
    refetchInterval: (q) => (q.state.data?.payment_status === 'unpaid' && q.state.data?.status === 'pending' ? 8000 : false),
  })

  if (isLoading) return <Loading />
  if (error) return (
    <div className="container section center"><Seo title="Order not found" /><h1 style={{ fontSize: 40 }}>We couldn't find that order</h1>
      <p className="lede" style={{ margin: '14px auto 24px' }}>Check the order number and email, or sign in to the account used at checkout.</p>
      <Link to="/track" className="btn">Track an order</Link></div>
  )

  const unpaid = o.payment_status === 'unpaid' && o.status === 'pending'
  const cancelled = o.status === 'cancelled'
  const first = o.address.full_name.split(' ')[0]

  const retry = async () => {
    setPaying(true)
    try {
      const r = await api(`/orders/${o.order_number}/pay`, { method: 'POST', params: { email: o.email } })
      const pay = await payWithRazorpay(r.razorpay, { name: o.address.full_name, email: o.email, phone: o.phone, method: o.payment_method, description: `Order ${o.order_number}` })
      await api('/payments/verify', { method: 'POST', auth: false, body: pay })
      toast.success('Payment received — thank you!')
      qc.invalidateQueries({ queryKey: ['order'] })
    } catch (e) { if (!e?.dismissed) toast.error(e.message || 'Payment failed') } finally { setPaying(false) }
  }

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <Seo title={`Order ${o.order_number}`} />
      <header style={{ padding: '48px 0 32px' }}>
        <span className="confirm-pill"><Check size={14} /> {cancelled ? 'Order cancelled' : unpaid ? 'Awaiting payment' : 'Order confirmed'}</span>
        <h1 style={{ fontSize: 'clamp(36px,5vw,52px)', margin: '20px 0 12px' }}>{cancelled ? 'This order was cancelled' : unpaid ? `Almost there, ${first}` : `Thank you, ${first}`}</h1>
        <p style={{ margin: 0 }}><b style={{ color: 'var(--ink)', fontWeight: 500 }}>Order #{o.order_number}</b> <span className="muted"> • Placed on {dateFmt(o.created_at)}</span></p>
        <p className="lede" style={{ marginTop: 12, maxWidth: '60ch' }}>
          {unpaid ? 'Your pieces are reserved for 30 minutes. Complete the payment to confirm your order.'
            : cancelled ? 'The payment window expired and the pieces have been released. You can place the order again any time.'
            : <>Your artisanal pieces are being prepared at our Khurja studio. A detailed receipt and signed kiln provenance certificate have been sent to <b style={{ color: 'var(--ink)', fontWeight: 400 }}>{o.email}</b>.</>}
        </p>
        {unpaid && <button className="btn" onClick={retry} disabled={paying} style={{ marginTop: 12 }}>{paying ? 'Opening payment…' : `Pay ${inr(o.total)} now`}</button>}
      </header>
      <div className="co-grid" style={{ gridTemplateColumns: '1fr 440px' }}>
        <div>
          <section className="card co-card" aria-labelledby="tl">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div><h2 id="tl" style={{ fontSize: 26, marginBottom: 4 }}>Kiln Dispatch &amp; Delivery Timeline</h2><small className="muted">Estimated delivery: <b style={{ color: 'var(--ink)', fontWeight: 500 }}>4–6 business days</b></small></div>
              <span className={`status-pill ${o.status === 'delivered' ? 'ok' : cancelled ? 'bad' : ''}`}>{o.status === 'pending' ? 'Pending' : o.status === 'confirmed' ? 'In progress' : o.status}</span>
            </div>
            <ol className="timeline" style={{ borderTop: '1px solid var(--line)', paddingTop: 22 }}>
              {o.timeline.map((s, i) => (
                <li key={s.key} className={s.done ? 'done' : s.current ? 'current' : ''}>
                  <i>{s.done ? <Check size={14} /> : i + 1}</i>
                  <div><b>{i + 1}. {s.key === 'delivered' ? `Delivered to ${o.address.city}` : s.title}</b><span>{s.key === 'delivered' ? `Arriving at ${o.address.line1}, ${o.address.city} ${o.address.pincode}.` : s.description}</span></div>
                </li>
              ))}
            </ol>
          </section>
          <section className="card co-card" aria-labelledby="dp">
            <h2 id="dp" style={{ fontSize: 24 }}>Delivery &amp; Packaging Details</h2>
            <div className="kv">
              <div><small>Recipient</small><b>{o.address.full_name}</b><p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ''}, {o.address.city} {o.address.pincode}</p></div>
              <div><small>Packaging</small><b>Triple-cushioned honeycomb eco-packaging</b><br /><span className="chip chip-sand" style={{ marginTop: 6 }}>Free</span></div>
              <div><small>Payment method</small><b>{PM[o.payment_method]}{o.payment_status === 'paid' ? ' (Verified)' : ''}</b><p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{o.payment_status === 'paid' ? 'Instant settlement' : o.payment_method === 'cod' ? `Pay ${inr(o.total)} on delivery` : 'Payment pending'}</p></div>
            </div>
          </section>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}><Link to="/track" className="btn">Track order</Link><Link to="/shop" className="btn btn-outline">Continue exploring Maati</Link></div>
        </div>
        <aside className="card co-card" aria-label="Order summary">
          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: 12 }}><h2 style={{ fontSize: 24, margin: 0 }}>Order Summary</h2><small className="muted">{plural(o.items.reduce((n, i) => n + i.qty, 0), 'item')}</small></div>
          {o.items.map((i, k) => (
            <div key={k} className="mini"><Img id={i.image} alt="" sizes="56px" /><div><h4><Link to={`/product/${i.slug}`}>{i.name}</Link></h4><small>Qty: {i.qty}</small></div><span className="p">{inr(i.unit_price * i.qty)}</span></div>
          ))}
          <div style={{ marginTop: 14 }}>
            <div className="sum-row"><span>Subtotal</span><span>{inr(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="sum-row disc"><span>Discount ({o.promo_code})</span><span>−{inr(o.discount)}</span></div>}
            <div className="sum-row"><span>Insured Shatter-Proof Shipping</span><span className={o.shipping ? '' : 'free'}>{o.shipping ? inr(o.shipping) : 'FREE'}</span></div>
            <div className="sum-row"><span>Taxes</span><span>GST Included</span></div>
            <div className="sum-row total"><span>{o.payment_status === 'paid' ? 'Total Paid' : 'Total'}</span><b>{inr(o.total)}</b></div>
          </div>
          <div className="trust3" style={{ gridTemplateColumns: '1fr' }}><div><Shield size={16} />100% Shatter-Proof Guarantee</div><div><Hammer size={16} />Hand-Thrown in Khurja</div><div><Award size={16} />Signed Provenance Paper</div></div>
        </aside>
      </div>
    </div>
  )
}
