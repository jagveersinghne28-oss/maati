import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { Field, Modal } from '../components/Bits'
import { Heart, Card, Bank, Award, Chevron } from '../components/Icons'
import { api } from '../lib/api'
import { PHONE_RE, PIN_RE, STATES, dateFmt, inr, plural } from '../lib/format'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { useWishlist } from '../context/Wishlist'

const blank = { label: 'Home', full_name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', is_default: false }

function AddressModal({ initial, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ ...blank, ...initial, line2: initial?.line2 || '' })
  const [err, setErr] = useState({})
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, line2: f.line2 || null }
      return initial?.id ? api(`/me/addresses/${initial.id}`, { method: 'PUT', body }) : api('/me/addresses', { method: 'POST', body })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['addresses'] }); toast.success('Address saved'); onClose() },
  })
  const set = (k) => (e) => setF((c) => ({ ...c, [k]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    const v = {}
    if (f.full_name.trim().length < 2) v.full_name = 'Required'
    if (!PHONE_RE.test(f.phone.trim())) v.phone = 'Enter a valid mobile number'
    if (f.line1.trim().length < 3) v.line1 = 'Required'
    if (f.city.trim().length < 2) v.city = 'Required'
    if (!f.state) v.state = 'Select a state'
    if (!PIN_RE.test(f.pincode.trim())) v.pincode = 'Invalid PIN'
    setErr(v)
    if (!Object.keys(v).length) m.mutate()
  }
  return (
    <Modal title={initial?.id ? 'Edit address' : 'Add new address'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="row2"><Field label="Label" htmlFor="a-l"><input id="a-l" className="input" value={f.label} onChange={set('label')} placeholder="Home / Studio" /></Field>
          <Field label="Full name" htmlFor="a-n" error={err.full_name}><input id="a-n" className="input" value={f.full_name} onChange={set('full_name')} /></Field></div>
        <Field label="Mobile" htmlFor="a-p" error={err.phone}><input id="a-p" className="input" type="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Street address" htmlFor="a-1" error={err.line1}><input id="a-1" className="input" value={f.line1} onChange={set('line1')} /></Field>
        <Field label="Apartment / landmark" htmlFor="a-2"><input id="a-2" className="input" value={f.line2} onChange={set('line2')} /></Field>
        <div className="row3"><Field label="City" htmlFor="a-c" error={err.city}><input id="a-c" className="input" value={f.city} onChange={set('city')} /></Field>
          <Field label="State" htmlFor="a-s" error={err.state}><select id="a-s" className="input" value={f.state} onChange={set('state')}><option value="">Select</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="PIN" htmlFor="a-z" error={err.pincode}><input id="a-z" className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={set('pincode')} /></Field></div>
        <label className="check" style={{ marginBottom: 18 }}><input type="checkbox" checked={f.is_default} onChange={(e) => setF((c) => ({ ...c, is_default: e.target.checked }))} />Make this my default address</label>
        {m.error && <p className="err" role="alert">{m.error.message}</p>}
        <div style={{ display: 'flex', gap: 10 }}><button className="btn" disabled={m.isPending}>Save address</button><button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  )
}

function ProfileModal({ me, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ full_name: me.full_name || '', phone: me.phone || '' })
  const [err, setErr] = useState('')
  const m = useMutation({ mutationFn: () => api('/me', { method: 'PUT', body: f }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['me'] }); toast.success('Details updated'); onClose() } })
  return (
    <Modal title="Edit details" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (f.phone && !PHONE_RE.test(f.phone.trim())) return setErr('Enter a valid 10-digit mobile number'); setErr(''); m.mutate() }} noValidate>
        <Field label="Full name" htmlFor="p-n"><input id="p-n" className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label="Mobile number" htmlFor="p-p" error={err || m.error?.message}><input id="p-p" className="input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+91 98765 43210" /></Field>
        <div style={{ display: 'flex', gap: 10 }}><button className="btn" disabled={m.isPending}>Save</button><button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  )
}

export default function Account() {
  const { user, signOut } = useAuth()
  const wish = useWishlist()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [modal, setModal] = useState(null)
  const me = useQuery({ queryKey: ['me', user.id], queryFn: () => api('/me') })
  const addrs = useQuery({ queryKey: ['addresses', user.id], queryFn: () => api('/me/addresses') })
  const orders = useQuery({ queryKey: ['my-orders', user.id], queryFn: () => api('/me/orders') })
  const del = useMutation({ mutationFn: (id) => api(`/me/addresses/${id}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }) })
  const def = useMutation({ mutationFn: (id) => api(`/me/addresses/${id}/default`, { method: 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }) })
  const early = useMutation({ mutationFn: (v) => api('/me', { method: 'PUT', body: { early_access: v } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }) })

  const m = me.data
  const name = m?.full_name || user.user_metadata?.full_name || user.email.split('@')[0]
  const recent = orders.data?.[0]

  return (
    <div className="container" style={{ paddingBottom: 96 }}>
      <Seo title="My account" />
      <header style={{ padding: '48px 0 28px', display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'flex-end', flexWrap: 'wrap', borderBottom: '1px solid var(--line)', marginBottom: 32 }}>
        <div><span className="eyebrow">Collector account • Khurja guild</span><h1 style={{ fontSize: 'clamp(32px,4.5vw,48px)' }}>Welcome back, {name}</h1>
          <p className="lede" style={{ marginTop: 10 }}>Manage your saved personal details, delivery addresses, and Khurja ceramic orders.</p></div>
        <button className="btn btn-outline" onClick={async () => { await signOut(); nav('/', { replace: true }) }}>Sign out</button>
      </header>
      <div className="acct-grid">
        <div>
          <section className="card acct-card" aria-labelledby="pd">
            <div className="hd"><h2 id="pd">Personal Details</h2><button className="btn btn-outline btn-sm" onClick={() => m && setModal({ type: 'profile' })}>Edit details</button></div>
            <div className="kv2">
              <div><small>Full name</small><b>{name}</b></div>
              <div><small>Email address</small><b>{user.email}</b> {user.email_confirmed_at && <span className="chip chip-sand" style={{ marginLeft: 6 }}>✓ Verified</span>}</div>
              <div><small>Mobile number</small><b>{m?.phone || '—'}</b></div>
              <div><small>Member since</small><b>{m ? dateFmt(m.member_since, { month: 'long', year: 'numeric' }) : '—'}</b></div>
            </div>
          </section>
          <section className="card acct-card" aria-labelledby="ad">
            <div className="hd"><h2 id="ad">Saved Delivery Addresses</h2><button className="btn btn-outline btn-sm" onClick={() => setModal({ type: 'addr' })}>+ Add new address</button></div>
            {addrs.data?.length === 0 && <p className="muted">No saved addresses yet. They'll appear here after you save one at checkout.</p>}
            <div className="addr-grid">
              {addrs.data?.map((a) => (
                <div key={a.id} className={`addr-card ${a.is_default ? 'def' : ''}`}>
                  {a.is_default ? <span className="chip chip-sand">Default</span> : <span className="label" style={{ fontSize: 10 }}>{a.label}</span>}
                  <h4>{a.full_name}</h4><p className="muted" style={{ margin: 0 }}>{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</p><p className="muted" style={{ margin: '6px 0 0' }}>Mobile: {a.phone}</p>
                  <div className="acts"><button onClick={() => setModal({ type: 'addr', a })}>Edit</button>{!a.is_default && <button onClick={() => def.mutate(a.id)}>Set as default</button>}<button onClick={() => window.confirm('Remove this address?') && del.mutate(a.id, { onSuccess: () => toast.show('Address removed') })}>Remove</button></div>
                </div>
              ))}
            </div>
          </section>
          <section className="card acct-card" aria-labelledby="oh">
            <div className="hd"><h2 id="oh">Order History</h2></div>
            {orders.isLoading && <div className="skeleton" style={{ height: 80 }} />}
            {orders.data?.length === 0 && <p className="muted">You haven't placed an order yet. <Link to="/shop" className="ulink">Start browsing</Link>.</p>}
            {orders.data?.map((o) => (
              <Link key={o.order_number} to={`/order/${o.order_number}`} className="order-card" style={{ display: 'block' }}>
                <div className="r"><b>Order #{o.order_number}</b><span className={`status-pill ${o.status === 'delivered' ? 'ok' : o.status === 'cancelled' ? 'bad' : ''}`}>{o.status}</span></div>
                <div className="r" style={{ marginTop: 6, color: 'var(--muted)' }}><span>Placed on {dateFmt(o.created_at)} • {plural(o.item_count, 'item')}</span><b>{inr(o.total)}</b></div>
                {o.images && <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>{o.images.map((i, k) => <div key={k} style={{ width: 44, height: 52 }}><Img id={i} alt="" sizes="44px" style={{ width: 44, height: 52, objectFit: 'cover', borderRadius: 4 }} /></div>)}</div>}
              </Link>
            ))}
          </section>
        </div>
        <div>
          <section className="card acct-card" aria-labelledby="ro">
            <div className="hd"><h2 id="ro" style={{ fontSize: 22 }}>Recent Orders</h2>{recent && <span className="status-pill">{recent.status}</span>}</div>
            {recent ? (<><div className="order-card"><b>Order #{recent.order_number}</b><div className="r" style={{ margin: '4px 0 8px', color: 'var(--muted)' }}><span>Placed on {dateFmt(recent.created_at)}</span></div><div className="r"><span>{plural(recent.item_count, 'item')}</span><b>Total: {inr(recent.total)}</b></div></div>
              <Link to={`/order/${recent.order_number}`} className="btn btn-block">Track order</Link></>) : <p className="muted">Nothing here yet.</p>}
          </section>
          <section className="card acct-card" aria-labelledby="ql">
            <div className="hd"><h2 id="ql" style={{ fontSize: 22 }}>Account Quick Links &amp; Preferences</h2></div>
            <Link to="/wishlist" className="qlink"><Heart size={18} /><span className="grow">Saved WishlistX</span><Chevron size={16} /></Link>
            <div className="qlink"><Card size={18} /><span className="grow">Payment Methods<small>Securely handled by Razorpay at checkout</small></span></div>
            <div className="qlink"><Bank size={18} /><span className="grow">Early access to kiln drops<small style={{ color: 'var(--gold)' }}>{m?.early_access ? 'Early access enabled' : 'Disabled'}</small></span>
              <button className="switch" role="switch" aria-checked={!!m?.early_access} aria-label="Early access" onClick={() => early.mutate(!m?.early_access)} /></div>
            <Link to="/track" className="qlink"><Award size={18} /><span className="grow">Track a guest order<small>Using order number & email</small></span><Chevron size={16} /></Link>
          </section>
        </div>
      </div>
      {modal?.type === 'addr' && <AddressModal initial={modal.a} onClose={() => setModal(null)} />}
      {modal?.type === 'profile' && m && <ProfileModal me={m} onClose={() => setModal(null)} />}
    </div>
  )
}
