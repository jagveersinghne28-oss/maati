import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Seo from '../components/Seo'
import { Field } from '../components/Bits'
import { EMAIL_RE } from '../lib/format'

export default function Track() {
  const nav = useNavigate()
  const [num, setNum] = useState('')
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const go = (e) => {
    e.preventDefault()
    const n = num.trim().toUpperCase().replace(/^#/, '')
    if (!/^MT-\d{4,}$/.test(n)) return setErr('Order numbers look like MT-85042')
    if (!EMAIL_RE.test(email)) return setErr('Enter the email used at checkout')
    nav(`/order/${n}?email=${encodeURIComponent(email.trim())}`)
  }
  return (
    <div className="container" style={{ padding: '56px 0 96px' }}>
      <Seo title="Track your order" />
      <div className="narrow card" style={{ padding: 'clamp(24px,4vw,44px)', maxWidth: 520 }}>
        <span className="eyebrow">Kiln dispatch</span><h1 style={{ fontSize: 40, marginBottom: 12 }}>Track your order</h1>
        <p className="muted">Enter the order number from your confirmation email. No account needed.</p>
        <form onSubmit={go} noValidate style={{ marginTop: 24 }}>
          <Field label="Order number" htmlFor="on"><input id="on" className="input" placeholder="MT-85042" value={num} onChange={(e) => setNum(e.target.value)} /></Field>
          <Field label="Email address" htmlFor="oe"><input id="oe" className="input" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {err && <p className="err" role="alert" style={{ marginBottom: 12 }}>{err}</p>}
          <button className="btn btn-block">Track order</button>
        </form>
      </div>
    </div>
  )
}
