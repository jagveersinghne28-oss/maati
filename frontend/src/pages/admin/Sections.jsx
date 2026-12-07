import { useState } from 'react'
import Img from '../../components/Img'
import { Modal, Loading } from '../../components/Bits'
import { useToast } from '../../context/Toast'
import { dateFmt, inr } from '../../lib/format'
import { CrudTable, FormModal, useAdminList, useAdminMutation } from './parts'

const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const Pill = ({ s }) => <span className={`status-pill ${['delivered', 'paid', 'confirmed'].includes(s) && s !== 'confirmed' ? 'ok' : ['cancelled', 'failed'].includes(s) ? 'bad' : ''}`}>{String(s).replace('_', ' ')}</span>

/* ------------------------------------------------------------ dashboard */
export function Dashboard({ go }) {
  const { data: s, isLoading } = useAdminList('stats', { refetchInterval: 30_000 })
  if (isLoading) return <Loading />
  const cards = [
    ['Orders to ship', s.orders_to_ship, 'orders'], ['Awaiting payment', s.orders_pending_payment, 'orders'], ['Revenue (7 days)', inr(s.revenue_7d)],
    ['Revenue collected', inr(s.revenue_collected)], ['Booked revenue', inr(s.revenue_booked)], ['Live products', s.products, 'products'],
    ['Customers', s.customers], ['Workshop bookings', s.bookings, 'workshops'], ['Newsletter signups', s.subscribers, 'inbox'], ['Unread messages', s.messages, 'inbox'],
  ]
  return (
    <section>
      <div className="adm-head"><h2>Dashboard</h2></div>
      <div className="adm-cards">{cards.map(([l, v, t]) => <button key={l} className="adm-card" onClick={() => t && go(t)} disabled={!t}><small>{l}</small><b>{v}</b></button>)}</div>
      <div className="adm-two">
        <div><h3>Recent orders</h3><div className="adm-table-wrap"><table className="adm-table"><tbody>
          {s.recent_orders.map((o) => <tr key={o.order_number}><td><b>{o.order_number}</b><br /><small className="muted">{when(o.created_at)}</small></td><td>{o.email}</td><td>{inr(o.total)}</td><td><Pill s={o.status} /></td></tr>)}
          {!s.recent_orders.length && <tr><td className="muted" style={{ padding: 20 }}>No orders yet.</td></tr>}</tbody></table></div></div>
        <div><h3>Low stock</h3><div className="adm-table-wrap"><table className="adm-table"><tbody>
          {s.low_stock.map((p) => <tr key={p.slug}><td>{p.name}</td><td><b style={{ color: p.stock === 0 ? 'var(--danger)' : 'var(--gold)' }}>{p.stock} left</b></td></tr>)}
          {!s.low_stock.length && <tr><td className="muted" style={{ padding: 20 }}>Everything is well stocked.</td></tr>}</tbody></table></div></div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ orders */
const NEXT = { confirmed: 'packed', packed: 'shipped', shipped: 'delivered' }
function OrderModal({ number, onClose }) {
  const { data: o } = useAdminList(`orders/${number}`)
  const [note, setNote] = useState('')
  const toast = useToast()
  const m = useAdminMutation('orders', { invalidate: ['orders', `orders/${number}`, 'stats'], onDone: () => { toast.success('Order updated'); setNote('') } })
  if (!o) return <Modal title={`Order ${number}`} onClose={onClose}><Loading /></Modal>
  const set = (status) => m.mutate({ method: 'PUT', url: `/${number}/status`, body: { status, note: note || null } })
  const a = o.shipping_address
  return (
    <Modal title={`Order ${o.order_number}`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}><Pill s={o.status} /><Pill s={o.payment_status} /><span className="chip">{o.payment_method.toUpperCase()}</span><span className="chip">{when(o.created_at)}</span></div>
      <p style={{ fontSize: 14 }}><b style={{ color: 'var(--ink)' }}>{a.full_name}</b> · {o.phone}<br />{o.email}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</p>
      <div className="adm-table-wrap"><table className="adm-table"><tbody>{o.items.map((i, k) => <tr key={k}><td style={{ width: 44 }}>{i.image && <Img id={i.image} alt="" sizes="44px" style={{ width: 40, height: 48, objectFit: 'cover', borderRadius: 4 }} />}</td><td>{i.name} × {i.qty}</td><td>{inr(i.unit_price * i.qty)}</td></tr>)}
        <tr><td /><td>Shipping</td><td>{o.shipping ? inr(o.shipping) : 'Free'}</td></tr>{o.discount > 0 && <tr><td /><td>Discount ({o.promo_code})</td><td>−{inr(o.discount)}</td></tr>}
        <tr><td /><td><b>Total</b></td><td><b>{inr(o.total)}</b></td></tr></tbody></table></div>
      {o.razorpay_payment_id && <p className="hint" style={{ marginTop: 8 }}>Razorpay payment: {o.razorpay_payment_id}</p>}
      <h4 style={{ fontFamily: 'var(--sans)', margin: '18px 0 8px' }}>Timeline</h4>
      <ul className="adm-events">{o.events.map((e, k) => <li key={k}><b>{e.status}</b> — {e.note} <small className="muted">· {when(e.created_at)}</small></li>)}</ul>
      {!['cancelled', 'delivered'].includes(o.status) && o.status !== 'pending' && (
        <div style={{ marginTop: 16 }}>
          <input className="input" placeholder="Optional note for the timeline (e.g. courier tracking no.)" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 10 }} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {NEXT[o.status] && <button className="btn" disabled={m.isPending} onClick={() => set(NEXT[o.status])}>Mark as {NEXT[o.status]}</button>}
            <button className="btn btn-outline" disabled={m.isPending} onClick={() => window.confirm('Cancel this order and restock the items? Refund online payments from the Razorpay dashboard.') && set('cancelled')}>Cancel order</button>
          </div>
        </div>
      )}
      {o.status === 'pending' && <p className="alert alert-info" style={{ marginTop: 14 }}>Waiting for payment — the order expires automatically and releases stock after 30 minutes.</p>}
    </Modal>
  )
}

export function Orders() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const list = useAdminList(`orders?${new URLSearchParams({ ...(status && { status }), ...(q && { q }) })}`)
  return (
    <section>
      <div className="adm-head"><h2>Orders</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input className="input" style={{ width: 220, padding: '10px 14px' }} placeholder="Order no., email, phone, name" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" style={{ width: 160, padding: '10px 14px' }} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</select></div></div>
      {list.isLoading ? <Loading /> : <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>
        {list.data.map((o) => <tr key={o.order_number} className="click" onClick={() => setOpen(o.order_number)}><td><b>{o.order_number}</b><br /><small className="muted">{when(o.created_at)}</small></td><td>{o.customer}<br /><small className="muted">{o.email}</small></td><td>{o.items}</td><td>{inr(o.total)}</td><td>{o.payment_method.toUpperCase()} · <Pill s={o.payment_status} /></td><td><Pill s={o.status} /></td></tr>)}
        {!list.data.length && <tr><td colSpan={6} className="muted" style={{ padding: 24, textAlign: 'center' }}>No orders match.</td></tr>}</tbody></table></div>}
      {open && <OrderModal number={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

/* ------------------------------------------------------------ products */
export function Products() {
  const cats = useAdminList('categories')
  const glazes = useAdminList('glazes')
  const fields = [
    { key: 'name', label: 'Name', required: true, wide: true },
    { key: 'slug', label: 'URL slug', help: 'Leave blank to generate from the name' },
    { key: 'category_id', label: 'Category', type: 'select', numeric: true, options: (cats.data || []).map((c) => [c.id, c.name]) },
    { key: 'glaze_id', label: 'Glaze', type: 'select', numeric: true, options: (glazes.data || []).map((g) => [g.id, g.name]) },
    { key: 'price', label: 'Selling price (₹)', type: 'number', required: true, min: 1 },
    { key: 'mrp', label: 'MRP (₹)', type: 'number', required: true, min: 1, help: 'Shown struck-through; must be ≥ price' },
    { key: 'stock', label: 'Stock', type: 'number', required: true, min: 0 },
    { key: 'badge', label: 'Badge', help: 'e.g. Kiln Reserve, Set of 2' },
    { key: 'batch', label: 'Batch code', help: 'e.g. KH-214' },
    { key: 'capacity', label: 'Capacity / size', help: 'e.g. 280 ml' },
    { key: 'spec_line', label: 'Spec line (cards)', help: 'e.g. 22 cm · Cobalt & ivory glaze', wide: true },
    { key: 'short_description', label: 'Short description', wide: true },
    { key: 'description', label: 'About the product', type: 'textarea', rows: 5 },
    { key: 'highlights', label: 'Highlights (one per line)', type: 'lines' },
    { key: 'images', label: 'Photos (first is the main photo)', type: 'images' },
    { key: 'is_featured', label: 'Featured', type: 'checkbox', checkLabel: 'Show on the home page' },
    { key: 'is_active', label: 'Visible', type: 'checkbox', default: true, checkLabel: 'Visible in the store' },
  ]
  return <CrudTable title="Products" path="products" noun="product" fields={fields} searchKeys={['name', 'slug']} hint="Deleting a product that has orders archives it (hides it) so order history stays intact."
    columns={[
      { key: 'img', label: '', render: (r) => r.images[0] && <Img id={r.images[0]} alt="" sizes="48px" style={{ width: 44, height: 54, objectFit: 'cover', borderRadius: 4 }} /> },
      { key: 'name', label: 'Product', render: (r) => <><b>{r.name}</b><br /><small className="muted">{r.category_name || 'No category'}</small></> },
      { key: 'price', label: 'Price', render: (r) => inr(r.price) },
      { key: 'stock', label: 'Stock', render: (r) => <b style={{ color: r.stock === 0 ? 'var(--danger)' : r.stock <= 3 ? 'var(--gold)' : 'inherit' }}>{r.stock}</b> },
      { key: 'is_active', label: 'Status', render: (r) => (r.is_active ? <Pill s="live" /> : <span className="status-pill bad">hidden</span>) }]} />
}

/* ------------------------------------------------------------ simple tables */
export const Categories = () => <CrudTable title="Categories" path="categories" noun="category" searchKeys={['name', 'slug']}
  columns={[{ key: 'name', label: 'Name', render: (r) => <><b>{r.name}</b><br /><small className="muted">/{r.slug}</small></> }, { key: 'price_note', label: 'Note' }, { key: 'sort', label: 'Order' }]}
  fields={[{ key: 'name', label: 'Name', required: true }, { key: 'slug', label: 'URL slug', help: 'Blank = auto', readOnly: true },
    { key: 'italic', label: 'Italic word in title', help: 'e.g. Kulhars (must appear in the name)' }, { key: 'price_note', label: 'Note chip', help: 'e.g. Sets of 2 & 4' },
    { key: 'tagline', label: 'Tagline', type: 'textarea', rows: 2 }, { key: 'description', label: 'Description', type: 'textarea', rows: 3 },
    { key: 'cover_image', label: 'Cover photo', type: 'image' }, { key: 'cover_image_2', label: 'Second photo (categories page)', type: 'image' }, { key: 'sort', label: 'Display order', type: 'number' }]} />

export const Glazes = () => <CrudTable title="Glazes" path="glazes" noun="glaze" searchKeys={['name']}
  columns={[{ key: 'sw', label: '', render: (r) => <i style={{ display: 'inline-block', width: 24, height: 24, borderRadius: '50%', background: r.swatch, border: '1px solid var(--line)' }} /> }, { key: 'name', label: 'Name' }, { key: 'description', label: 'Description' }]}
  fields={[{ key: 'name', label: 'Name', required: true }, { key: 'swatch', label: 'Swatch colour', type: 'color', default: '#e8dcc4' }, { key: 'description', label: 'Description', type: 'textarea', rows: 2 }, { key: 'sort', label: 'Display order', type: 'number' }]} />

export const Team = () => <CrudTable title="Team" path="team" noun="team member" searchKeys={['name']} hint="Upload each person's own photo here — it shows on the Home, Guild and Studio pages."
  columns={[{ key: 'ph', label: '', render: (r) => (r.photo ? <Img id={r.photo} alt="" sizes="48px" style={{ width: 44, height: 54, objectFit: 'cover', borderRadius: 4 }} /> : <span className="chip">no photo</span>) }, { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }]}
  fields={[{ key: 'name', label: 'Name', required: true }, { key: 'role', label: 'Role' }, { key: 'bio', label: 'Short bio', type: 'textarea', rows: 3 }, { key: 'photo', label: 'Photo', type: 'image' }, { key: 'sort', label: 'Display order', type: 'number' }]} />

export const Promos = () => <CrudTable title="Promo codes" path="promo-codes" idKey="code" noun="promo code" searchKeys={['code', 'description']}
  columns={[{ key: 'code', label: 'Code', render: (r) => <b>{r.code}</b> }, { key: 'description', label: 'What it does' }, { key: 'v', label: 'Value', render: (r) => (r.kind === 'percent' ? `${r.value}%` : inr(r.value)) }, { key: 'used_count', label: 'Used', render: (r) => `${r.used_count}${r.usage_limit ? ` / ${r.usage_limit}` : ''}` }, { key: 'is_active', label: 'Status', render: (r) => (r.is_active ? <Pill s="live" /> : <span className="status-pill bad">off</span>) }]}
  fields={[{ key: 'code', label: 'Code', required: true, readOnly: true, help: 'Letters/numbers, e.g. DIWALI15' }, { key: 'description', label: 'Description', wide: true },
    { key: 'kind', label: 'Type', type: 'select', required: true, options: [['percent', 'Percent off'], ['flat', 'Flat ₹ off']], default: 'percent' }, { key: 'value', label: 'Value', type: 'number', required: true, min: 1 },
    { key: 'min_subtotal', label: 'Minimum subtotal (₹)', type: 'number', default: 0 }, { key: 'max_discount', label: 'Max discount (₹)', type: 'number', help: 'Percent codes only' },
    { key: 'usage_limit', label: 'Usage limit', type: 'number' }, { key: 'expires_at', label: 'Expires', type: 'datetime' }, { key: 'is_active', label: 'Active', type: 'checkbox', default: true, checkLabel: 'Code can be used' }]} />

/* ------------------------------------------------------------ workshops */
export function Workshops() {
  const list = useAdminList('workshops')
  const bookings = useAdminList('bookings')
  const [edit, setEdit] = useState(null)
  const [sess, setSess] = useState(null)
  const m = useAdminMutation('workshops', { onDone: () => { setEdit(null); setSess(null) } })
  const sm = useAdminMutation('sessions', { invalidate: ['workshops'] })
  const fields = [{ key: 'title', label: 'Title', required: true, wide: true }, { key: 'level', label: 'Level', help: 'e.g. Beginner' }, { key: 'duration_minutes', label: 'Duration (minutes)', type: 'number', required: true },
    { key: 'price', label: 'Price per person (₹)', type: 'number', required: true }, { key: 'max_seats', label: 'Seats per session', type: 'number', required: true }, { key: 'summary', label: 'Summary', wide: true },
    { key: 'description', label: 'Description', type: 'textarea' }, { key: 'image', label: 'Photo', type: 'image' }, { key: 'is_active', label: 'Active', type: 'checkbox', default: true, checkLabel: 'Bookable' }]
  return (
    <section>
      <div className="adm-head"><h2>Workshops</h2><button className="btn" onClick={() => setEdit({})}>+ Add workshop</button></div>
      {list.data?.map((w) => (
        <div key={w.id} className="adm-ws">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div><b style={{ color: 'var(--ink)', fontSize: 17 }}>{w.title}</b> {!w.is_active && <span className="status-pill bad">hidden</span>}<br /><small className="muted">{inr(w.price)} / person · {w.duration_minutes} min · {w.max_seats} seats</small></div>
            <div className="adm-acts"><button onClick={() => setEdit(w)}>Edit</button><button onClick={() => setSess(w)}>+ Session</button><button className="danger" onClick={() => window.confirm('Delete this workshop?') && m.mutate({ method: 'DELETE', url: `/${w.id}` })}>Delete</button></div></div>
          <div className="sessions">{w.sessions.map((s) => (
            <span key={s.id} className="chip">{when(s.starts_at)} · {s.seats_left} left <button className="danger-x" aria-label="Delete session" onClick={() => window.confirm('Delete this session?') && sm.mutate({ method: 'DELETE', url: `/${s.id}` })}>✕</button></span>
          ))}{!w.sessions.length && <small className="muted">No sessions yet.</small>}</div>
        </div>
      ))}
      <h3 style={{ margin: '28px 0 12px' }}>Bookings</h3>
      <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>Booking</th><th>Guest</th><th>Workshop</th><th>Seats</th><th>Paid</th><th>Status</th></tr></thead><tbody>
        {bookings.data?.map((b) => <tr key={b.booking_number}><td><b>{b.booking_number}</b></td><td>{b.name}<br /><small className="muted">{b.email} · {b.phone}</small></td><td>{b.title}<br /><small className="muted">{when(b.starts_at)}</small></td><td>{b.seats}</td><td>{inr(b.total)}</td><td><Pill s={b.status} /></td></tr>)}
        {!bookings.data?.length && <tr><td colSpan={6} className="muted" style={{ padding: 24, textAlign: 'center' }}>No bookings yet.</td></tr>}</tbody></table></div>
      {edit && <FormModal title={edit.id ? 'Edit workshop' : 'Add workshop'} fields={fields} row={edit.id ? edit : null} saving={m.isPending} onClose={() => setEdit(null)} onSave={(b) => (edit.id ? m.mutate({ method: 'PUT', url: `/${edit.id}`, body: b }) : m.mutate({ method: 'POST', body: b }))} />}
      {sess && <FormModal title={`New session: ${sess.title}`} fields={[{ key: 'starts_at', label: 'Starts', type: 'datetime', required: true }, { key: 'seats', label: 'Seats', type: 'number', required: true, default: sess.max_seats }]} saving={m.isPending} onClose={() => setSess(null)} onSave={(b) => m.mutate({ method: 'POST', url: `/${sess.id}/sessions`, body: b })} />}
    </section>
  )
}
