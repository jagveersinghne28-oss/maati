import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo'
import { Field, Loading } from '../components/Bits'
import { Eye, EyeOff, Clock, Pin, Award } from '../components/Icons'
import { useAuth } from '../context/Auth'
import { EMAIL_RE, PHONE_RE } from '../lib/format'

function strength(p) {
  let s = 0
  if (p.length >= 8) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++
  return s
}
const friendly = (m = '') => {
  if (/invalid login/i.test(m)) return 'Incorrect email or password.'
  if (/not confirmed/i.test(m)) return 'Please confirm your email first - check your inbox for the link.'
  if (/already registered/i.test(m)) return 'An account with this email already exists. Try signing in.'
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Please wait a few minutes and try again.'
  if (/provider is not enabled/i.test(m)) return 'Google sign-in is not enabled for this project yet.'
  return m || 'Something went wrong. Please try again.'
}

export default function Login() {
  const { user, loading, signIn, signUp, signInGoogle, sendOtp, verifyOtp } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const dest = loc.state?.from || (user?.app_metadata?.role === 'admin' ? '/admin' : '/account')
  const [tab, setTab] = useState(new URLSearchParams(loc.search).get('tab') === 'signup' ? 'signup' : 'signin')
  const [mode, setMode] = useState('password') // password | otp
  const [otpSent, setOtpSent] = useState(false)
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', otp: '' })
  const [show, setShow] = useState(false)
  const [keep, setKeep] = useState(true)
  const [err, setErr] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => { setF((c) => ({ ...c, [k]: e.target.value })); setErr((c) => ({ ...c, [k]: undefined, form: undefined })) }

  if (loading) return <Loading />
  if (user) return <Navigate to={dest} replace />

  const run = async (fn) => {
    setBusy(true); setMsg('')
    try { await fn() } catch (e) { setErr((c) => ({ ...c, form: friendly(e.message) })) } finally { setBusy(false) }
  }
  const submit = (e) => {
    e.preventDefault()
    const v = {}
    if (!EMAIL_RE.test(f.email)) v.email = 'Enter a valid email address'
    if (tab === 'signup') {
      if (f.name.trim().length < 2) v.name = 'Enter your full name'
      if (f.phone && !PHONE_RE.test(f.phone.trim())) v.phone = 'Enter a valid 10-digit mobile number'
      if (strength(f.password) < 2 || f.password.length < 8) v.password = 'Use at least 8 characters with letters and numbers'
    } else if (mode === 'password' && !f.password) v.password = 'Enter your password'
    if (mode === 'otp' && otpSent && !/^\d{6,8}$/.test(f.otp.trim())) v.otp = 'Enter the code from your email'
    setErr(v)
    if (Object.keys(v).length) return
    run(async () => {
      if (tab === 'signup') {
        const r = await signUp({ email: f.email.trim(), password: f.password, fullName: f.name.trim(), phone: f.phone.trim() })
        if (r.needsConfirmation) setMsg('Welcome to the guild! We have sent a confirmation link to your email — open it to activate your account.')
        else nav(dest, { replace: true })
      } else if (mode === 'otp') {
        if (!otpSent) { await sendOtp(f.email.trim()); setOtpSent(true); setMsg('We emailed you a sign-in code. Enter it below.') }
        else { await verifyOtp(f.email.trim(), f.otp.trim()); nav(dest, { replace: true }) }
      } else { await signIn(f.email.trim(), f.password); nav(dest, { replace: true }) }
    })
  }
  const s = strength(f.password)

  return (
    <div className="container">
      <Seo title={tab === 'signup' ? 'Create account' : 'Sign in'} />
      <div className="auth">
        <section className="auth-side" style={{ '--bgimg': 'url(/img/f2-w1100.webp)' }}>
          <span className="chip">● Khurja kiln archive</span>
          <span className="eyebrow" style={{ color: '#d9c8bd', letterSpacing: '.18em' }}>Collector access</span>
          <h2>Join the Maati Collector Guild</h2>
          <p>Step inside our Khurja studio. Experience small-batch stoneware shaped by master hands and fired in wood-ash kilns.</p>
          <ul><li style={{ display: 'flex', gap: 12 }}><Clock size={16} />48h early access to limited Khurja kiln drops</li><li style={{ display: 'flex', gap: 12 }}><Pin size={16} />Saved studio addresses &amp; white-glove ceramic dispatch</li><li style={{ display: 'flex', gap: 12 }}><Award size={16} />Heirloom provenance certificates signed by the potter</li></ul>
        </section>
        <section className="card auth-card" aria-label="Account">
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={tab === 'signin'} onClick={() => { setTab('signin'); setErr({}); setMsg('') }}>Sign In</button>
            <button role="tab" aria-selected={tab === 'signup'} onClick={() => { setTab('signup'); setMode('password'); setErr({}); setMsg('') }}>Create Account</button>
          </div>
          <h1 style={{ fontSize: 30 }}>{tab === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted" style={{ fontSize: 13, marginBottom: 22 }}>{tab === 'signup' ? 'Save addresses, track orders and keep your wishlist across devices.' : 'Enter your studio credentials to access your collection.'}</p>
          {err.form && <div className="alert alert-error" role="alert">{err.form}</div>}
          {msg && <div className="alert alert-ok" role="status">{msg}</div>}
          <form onSubmit={submit} noValidate>
            {tab === 'signup' && <Field label="Full name" htmlFor="name" error={err.name}><input id="name" className="input" autoComplete="name" value={f.name} onChange={set('name')} placeholder="Ananya Sharma" aria-invalid={!!err.name} /></Field>}
            <Field label="Email address" htmlFor="email" error={err.email}><input id="email" type="email" className="input" autoComplete="email" value={f.email} onChange={set('email')} placeholder="ananya.sharma@example.com" aria-invalid={!!err.email} /></Field>
            {tab === 'signup' && <Field label="Mobile (optional)" htmlFor="phone" error={err.phone}><input id="phone" type="tel" className="input" autoComplete="tel-national" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" aria-invalid={!!err.phone} /></Field>}
            {(tab === 'signup' || mode === 'password') && (
              <div className="field">
                <label htmlFor="pw"><span>Password</span>{tab === 'signin' && <Link to="/forgot-password" className="ulink" style={{ textTransform: 'none', letterSpacing: 0 }}>Forgot Password?</Link>}</label>
                <div className="pw-wrap">
                  <input id="pw" type={show ? 'text' : 'password'} className="input" autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} placeholder="••••••••••••" aria-invalid={!!err.password} style={{ paddingRight: 48 }} />
                  <button type="button" onClick={() => setShow((x) => !x)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                {tab === 'signup' && f.password && <div className="pw-meter" aria-hidden>{[1, 2, 3, 4].map((n) => <i key={n} className={s >= n ? (s < 3 ? 'weak' : 'on') : ''} />)}</div>}
                {err.password && <span className="err" role="alert">{err.password}</span>}
              </div>
            )}
            {tab === 'signin' && mode === 'otp' && otpSent && <Field label="Sign-in code" htmlFor="otp" error={err.otp}><input id="otp" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={f.otp} onChange={set('otp')} placeholder="123456" aria-invalid={!!err.otp} /></Field>}
            {tab === 'signin' && mode === 'password' && <label className="check" style={{ marginBottom: 18 }}><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Keep me signed in</label>}
            <button className="btn btn-block" disabled={busy} style={{ padding: 16 }}>
              {busy ? <span className="spinner" /> : tab === 'signup' ? 'Create account' : mode === 'otp' ? (otpSent ? 'Verify & sign in' : 'Email me a code') : 'Sign In to Maati'}
            </button>
          </form>
          <div className="or">or continue with</div>
          <div className="row2">
            <button type="button" className="btn btn-outline" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 13 }} onClick={() => run(signInGoogle)}>Continue with Google</button>
            {tab === 'signin' && <button type="button" className="btn btn-outline" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 13 }} onClick={() => { setMode((m) => (m === 'otp' ? 'password' : 'otp')); setOtpSent(false); setErr({}); setMsg('') }}>{mode === 'otp' ? 'Use password instead' : 'Continue with email OTP'}</button>}
          </div>
          <p className="hint center" style={{ marginTop: 22 }}>By continuing, you agree to Maati's <Link className="ulink" to="/terms">Terms of Craft</Link> &amp; <Link className="ulink" to="/privacy">Privacy Policy</Link>.</p>
        </section>
      </div>
    </div>
  )
}
