import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '../lib/api'
import { EMAIL_RE } from '../lib/format'

export function NewsletterForm({ source = 'site', cta = 'Join the list', placeholder = 'Enter your email address' }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const m = useMutation({ mutationFn: () => api('/newsletter', { method: 'POST', body: { email, source }, auth: false }) })

  const submit = (e) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email)) return setError('Please enter a valid email address')
    setError('')
    m.mutate(undefined, { onSuccess: () => setEmail('') })
  }
  if (m.isSuccess) return <p className="alert alert-ok" role="status">You're on the ledger. Watch your inbox for the next kiln opening.</p>
  return (
    <form onSubmit={submit} noValidate>
      <div className="news-form">
        <label className="sr" htmlFor={`nl-${source}`}>Email address</label>
        <input id={`nl-${source}`} className="input" type="email" autoComplete="email" placeholder={placeholder}
          value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} />
        <button className="btn" disabled={m.isPending}>{m.isPending ? 'Joining…' : cta}</button>
      </div>
      {(error || m.error) && <p className="err" role="alert">{error || m.error.message}</p>}
    </form>
  )
}

export default function NewsletterSection({ variant = 'band' }) {
  return (
    <section className="news" aria-labelledby="news-h">
      <div className="container">
        <span className="eyebrow">{variant === 'ledger' ? 'The patronage ledger' : 'Studio dispatch'}</span>
        <h2 id="news-h">Private Kiln <em>Openings</em></h2>
        <p className="lede" style={{ margin: '0 auto' }}>Receive quiet invitations forty-eight hours before each small-batch Khurja firing is released to the public archive.</p>
        <NewsletterForm source={`band-${variant}`} />
      </div>
    </section>
  )
}
