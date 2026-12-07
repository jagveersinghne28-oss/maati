import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Seo from '../components/Seo'
import Img from '../components/Img'
import { Field, Modal } from '../components/Bits'
import NewsletterSection from '../components/Newsletter'
import Team from '../components/Team'
import { ARCHIVE } from '../lib/archive'
import { api } from '../lib/api'
import { payWithRazorpay } from '../lib/razorpay'
import { EMAIL_RE, PHONE_RE, imgSrc, inr } from '../lib/format'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'

const KINDS = ['All', ...new Set(ARCHIVE.map((a) => a.kind))]
const when = (d) => new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function BookingModal({ workshop, onClose }) {
  const { user, name } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const [sid, setSid] = useState(workshop.sessions[0]?.id || '')
  const [f, setF] = useState({ name: name || '', email: user?.email || '', phone: '', seats: 1 })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const [formErr, setFormErr] = useState('')
  const session = workshop.sessions.find((s) => s.id === sid)
  const set = (k) => (e) => setF((c) => ({ ...c, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const v = {}
    if (f.name.trim().length < 2) v.name = 'Required'
    if (!EMAIL_RE.test(f.email)) v.email = 'Enter a valid email'
    if (!PHONE_RE.test(f.phone.trim())) v.phone = 'Enter a valid mobile number'
    setErr(v)
    if (Object.keys(v).length || !sid) return
    setBusy(true); setFormErr('')
    try {
      const b = await api('/studio/bookings', { method: 'POST', body: { session_id: sid, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), seats: Number(f.seats) } })
      try {
        const pay = await payWithRazorpay(b.razorpay, { name: f.name, email: f.email, phone: f.phone, description: workshop.title })
        await api('/payments/verify', { method: 'POST', auth: false, body: pay })
        setDone(b.booking_number); qc.invalidateQueries({ queryKey: ['workshops'] })
      } catch (pe) {
        setFormErr(pe?.dismissed ? 'Payment was not completed. Your seats are held briefly - try again or pick another session.' : pe.message)
        qc.invalidateQueries({ queryKey: ['workshops'] })
      }
    } catch (ex) { setFormErr(ex.message) } finally { setBusy(false) }
  }
  useEffect(() => { if (done) toast.success('Workshop booked!') }, [done]) // eslint-disable-line

  if (done) return (
    <Modal title="You're booked in" onClose={onClose}>
      <p>Booking <b style={{ color: 'var(--ink)' }}>{done}</b> is confirmed for <b style={{ color: 'var(--ink)' }}>{workshop.title}</b>{session && <> on {when(session.starts_at)}</>}. We've noted {f.email} for your confirmation and studio directions.</p>
      <button className="btn" onClick={onClose}>Done</button>
    </Modal>
  )
  return (
    <Modal title={`Book: ${workshop.title}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Choose a session" htmlFor="bk-s">
          <select id="bk-s" className="input" value={sid} onChange={(e) => setSid(e.target.value)}>
            {workshop.sessions.map((s) => <option key={s.id} value={s.id} disabled={s.seats_left < 1}>{when(s.starts_at)} — {s.seats_left} seats left</option>)}
          </select>
        </Field>
        <div className="row2">
          <Field label="Full name" htmlFor="bk-n" error={err.name}><input id="bk-n" className="input" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
          <Field label="Seats" htmlFor="bk-c"><select id="bk-c" className="input" value={f.seats} onChange={set('seats')}>{Array.from({ length: Math.min(6, session?.seats_left || 1) }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select></Field>
        </div>
        <Field label="Email" htmlFor="bk-e" error={err.email}><input id="bk-e" type="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Mobile" htmlFor="bk-p" error={err.phone}><input id="bk-p" type="tel" className="input" value={f.phone} onChange={set('phone')} autoComplete="tel-national" /></Field>
        {formErr && <div className="alert alert-error" role="alert">{formErr}</div>}
        <button className="btn btn-block" disabled={busy || !session}>{busy ? 'Processing…' : `Pay ${inr(workshop.price * f.seats)} & reserve`}</button>
      </form>
    </Modal>
  )
}

export default function Studio() {
  const [kind, setKind] = useState('All')
  const [lb, setLb] = useState(null)
  const [booking, setBooking] = useState(null)
  const loc = useLocation()
  const ws = useQuery({ queryKey: ['workshops'], queryFn: () => api('/studio/workshops', { auth: false }), staleTime: 30_000 })
  const list = ARCHIVE.filter((a) => kind === 'All' || a.kind === kind)

  useEffect(() => { if (loc.hash === '#workshops') document.getElementById('workshops')?.scrollIntoView({ behavior: 'smooth' }) }, [loc.hash, ws.data])
  useEffect(() => {
    if (lb === null) return
    const k = (e) => { if (e.key === 'Escape') setLb(null); if (e.key === 'ArrowRight') setLb((i) => (i + 1) % list.length); if (e.key === 'ArrowLeft') setLb((i) => (i - 1 + list.length) % list.length) }
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  }, [lb, list.length])

  return (
    <>
      <Seo title="Studio Archive & Workshops" description="Inside the Khurja studio: glaze studies, kiln tests and hands-on pottery workshops you can book." />
      <div className="container">
        <header className="page-head">
          <span className="eyebrow">The studio archive</span>
          <h1>Where Heritage Meets <em>Conscious Design</em></h1>
          <p className="lede">Inside the Khurja workshop as fresh kiln batches are unsealed - glaze studies, test firings and the quiet details that never make the product page.</p>
        </header>
        <div className="chips-row" role="group" aria-label="Filter archive">{KINDS.map((k) => <button key={k} className="pill" aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}</div>
        <div className="masonry">
          {list.map((a, i) => (
            <button key={a.image} onClick={() => setLb(i)} aria-label={`Open ${a.title}`}>
              <img src={imgSrc(a.image, 'w480')} srcSet={`${imgSrc(a.image, 'w480')} 480w, ${imgSrc(a.image)} 1100w`} sizes="(max-width: 700px) 50vw, 25vw" alt={`${a.title}: ${a.caption}`} loading="lazy" decoding="async" />
              <span className="cap"><b>{a.title}</b>{a.caption}</span>
            </button>
          ))}
        </div>
      </div>

      <section id="workshops" className="section bg-2" style={{ marginTop: 72 }}>
        <div className="container">
          <div className="sec-head"><div><span className="eyebrow">Hands-on</span><h2>Studio Workshops</h2></div><p>Learn on the kick-wheel with the Khurja guild. Small groups, all materials, tea and lunch included.</p></div>
          {ws.isLoading && <div className="skeleton" style={{ height: 240 }} />}
          {ws.data?.map((w) => (
            <article key={w.slug} className="card ws-card">
              <Img id={w.image} alt={w.title} sizes="280px" />
              <div>
                <span className="chip chip-sand">{w.level} • {Math.round(w.duration_minutes / 60 * 10) / 10} hrs</span>
                <h3 style={{ margin: '12px 0 8px' }}>{w.title}</h3>
                <p className="muted">{w.summary} {w.description}</p>
                <div className="sessions">{w.sessions.slice(0, 3).map((s) => <span key={s.id} className="chip">{when(s.starts_at)} · {s.seats_left} left</span>)}</div>
                <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="price" style={{ fontSize: 22 }}>{inr(w.price)} <small className="muted" style={{ fontFamily: 'var(--sans)', fontSize: 12 }}>per person</small></span>
                  <button className="btn" disabled={!w.sessions.some((s) => s.seats_left > 0)} onClick={() => setBooking(w)}>{w.sessions.some((s) => s.seats_left > 0) ? 'Reserve seats' : 'Fully booked'}</button>
                </div>
              </div>
            </article>
          ))}
          <p className="muted center" style={{ marginTop: 24 }}>Planning something bigger? <Link to="/contact" className="ulink">Write to the studio</Link> for private groups.</p>
        </div>
      </section>
      <Team />
      <NewsletterSection variant="ledger" />
      {booking && <BookingModal workshop={booking} onClose={() => setBooking(null)} />}
      {lb !== null && list[lb] && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={() => setLb(null)}>
          <button className="close" aria-label="Close">×</button>
          <button className="nav-btn" style={{ left: 12 }} aria-label="Previous" onClick={(e) => { e.stopPropagation(); setLb((lb - 1 + list.length) % list.length) }}>‹</button>
          <img src={imgSrc(list[lb].image)} alt={list[lb].title} onClick={(e) => e.stopPropagation()} />
          <button className="nav-btn" style={{ right: 12 }} aria-label="Next" onClick={(e) => { e.stopPropagation(); setLb((lb + 1) % list.length) }}>›</button>
        </div>
      )}
    </>
  )
}
