import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import Seo from '../components/Seo'
import { Field } from '../components/Bits'
import { api } from '../lib/api'
import { EMAIL_RE } from '../lib/format'

export default function Contact() {
  const [f, setF] = useState({ name: '', email: '', phone: '', topic: 'Bespoke / custom order', message: '' })
  const [err, setErr] = useState({})
  const m = useMutation({ mutationFn: () => api('/contact', { method: 'POST', auth: false, body: { ...f, phone: f.phone || null } }) })
  const set = (k) => (e) => setF((c) => ({ ...c, [k]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    const v = {}
    if (f.name.trim().length < 2) v.name = 'Please tell us your name'
    if (!EMAIL_RE.test(f.email)) v.email = 'Enter a valid email'
    if (f.message.trim().length < 10) v.message = 'Tell us a little more (at least 10 characters)'
    setErr(v)
    if (!Object.keys(v).length) m.mutate()
  }
  return (
    <div className="container" style={{ padding: '56px 0 96px' }}>
      <Seo title="Contact & bespoke orders" description="Write to the Maati studio for bespoke dinner services, gifting, wholesale and order support." />
      <div className="split" style={{ alignItems: 'start' }}>
        <div>
          <span className="eyebrow">The atelier</span><h1 style={{ fontSize: 'clamp(36px,5vw,56px)' }}>Write to the <em style={{ color: 'var(--clay)' }}>studio</em></h1>
          <p className="lede" style={{ margin: '18px 0 28px' }}>Planning a bespoke dinner service, corporate gifting or a wedding registry? Tell us about it and a member of the Khurja studio will reply within one working day.</p>
          <ul className="ticks"><li>Bespoke glaze colours and monograms on 12+ pieces</li><li>Gifting &amp; wholesale pricing</li><li>Order support and shatter-replacement claims</li></ul>
        </div>
        <div className="card" style={{ padding: 'clamp(22px,4vw,36px)' }}>
          {m.isSuccess ? <div className="alert alert-ok" role="status">Thank you — your message has reached the studio. We'll reply to {f.email} shortly.</div> : (
            <form onSubmit={submit} noValidate>
              <Field label="Your name" htmlFor="c-n" error={err.name}><input id="c-n" className="input" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
              <div className="row2"><Field label="Email" htmlFor="c-e" error={err.email}><input id="c-e" type="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
                <Field label="Mobile (optional)" htmlFor="c-p"><input id="c-p" type="tel" className="input" value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field></div>
              <Field label="Topic" htmlFor="c-t"><select id="c-t" className="input" value={f.topic} onChange={set('topic')}>{['Bespoke / custom order', 'Order support', 'Gifting & wholesale', 'Studio workshops', 'Something else'].map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Message" htmlFor="c-m" error={err.message}><textarea id="c-m" className="input" maxLength={2000} value={f.message} onChange={set('message')} /></Field>
              {m.error && <p className="err" role="alert" style={{ marginBottom: 12 }}>{m.error.message}</p>}
              <button className="btn btn-block" disabled={m.isPending}>{m.isPending ? 'Sending…' : 'Send message'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
