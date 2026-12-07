import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo'
import { Field, Loading } from '../components/Bits'
import { useAuth } from '../context/Auth'
import { supabase } from '../lib/supabase'
import { EMAIL_RE } from '../lib/format'

/** Landing page for email-confirmation, magic-link and OAuth redirects (PKCE). */
export function AuthCallback() {
  const nav = useNavigate()
  const { user, loading } = useAuth()
  const [error, setError] = useState('')
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const desc = p.get('error_description') || new URLSearchParams(window.location.hash.slice(1)).get('error_description')
    if (desc) setError(desc.replace(/\+/g, ' '))
    const code = p.get('code')
    if (code) supabase.auth.exchangeCodeForSession(code).catch((e) => setError(e.message))
  }, [])
  useEffect(() => { if (!loading && user) nav(user.app_metadata?.role === 'admin' ? '/admin' : '/account', { replace: true }) }, [user, loading, nav])
  if (error) return (
    <div className="container section center"><Seo title="Sign in" /><h1 style={{ fontSize: 36 }}>That link didn't work</h1><p className="lede" style={{ margin: '12px auto 24px' }}>{error}</p><Link to="/login" className="btn">Back to sign in</Link></div>
  )
  return <Loading />
}

export function ForgotPassword() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email)) return setErr('Enter a valid email address')
    setBusy(true); setErr('')
    try { await resetPassword(email.trim()); setDone(true) } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }
  return (
    <div className="container" style={{ padding: '56px 0 96px' }}>
      <Seo title="Reset password" />
      <div className="card" style={{ padding: 'clamp(24px,4vw,44px)', maxWidth: 480, margin: '0 auto' }}>
        <h1 style={{ fontSize: 34, marginBottom: 10 }}>Reset your password</h1>
        {done ? <div className="alert alert-ok" role="status">If an account exists for {email}, a reset link is on its way.</div> : (
          <form onSubmit={submit} noValidate>
            <p className="muted" style={{ marginBottom: 20 }}>Enter your email and we'll send you a link to choose a new password.</p>
            <Field label="Email address" htmlFor="fe" error={err}><input id="fe" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
            <button className="btn btn-block" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
        <p className="center" style={{ marginTop: 20 }}><Link to="/login" className="ulink">Back to sign in</Link></p>
      </div>
    </div>
  )
}

export function ResetPassword() {
  const { updatePassword, user, loading } = useAuth()
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading) return <Loading />
  const submit = async (e) => {
    e.preventDefault()
    if (pw.length < 8) return setErr('Use at least 8 characters')
    setBusy(true); setErr('')
    try { await updatePassword(pw); nav('/account', { replace: true }) } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }
  return (
    <div className="container" style={{ padding: '56px 0 96px' }}>
      <Seo title="Choose a new password" />
      <div className="card" style={{ padding: 'clamp(24px,4vw,44px)', maxWidth: 480, margin: '0 auto' }}>
        <h1 style={{ fontSize: 34, marginBottom: 14 }}>Choose a new password</h1>
        {!user ? <div className="alert alert-error">This reset link is invalid or has expired. <Link className="ulink" to="/forgot-password">Request a new one</Link>.</div> : (
          <form onSubmit={submit} noValidate>
            <Field label="New password" htmlFor="np" error={err}><input id="np" type="password" className="input" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
            <button className="btn btn-block" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
