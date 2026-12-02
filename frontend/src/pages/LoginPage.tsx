import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand"><span className="brand-symbol"><Activity size={21} /></span><span>MAINTAIN<span className="brand-accent">IQ</span></span></div>
        <div className="visual-copy">
          <span className="overline">SMART MAINTENANCE OPERATIONS</span>
          <h1>Every tool.<br />Accounted for.</h1>
          <p>A single, reliable workspace to monitor cabinet access, track tools and keep maintenance operations moving.</p>
        </div>
        <div className="visual-foot"><span className="online-pulse" /> RFID CABINET MONITORING <span>·</span> CONTROL CENTER</div>
        <div className="visual-grid" />
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-login-brand"><span className="brand-symbol"><Activity size={20} /></span> MAINTAIN<span className="brand-accent">IQ</span></div>
          <div className="login-heading">
            <span className="overline">OPERATOR ACCESS</span>
            <h2>Welcome back</h2>
            <p>Sign in with your assigned account to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="username">Username</label>
            <div className="field-wrap">
              <UserRound size={18} />
              <input id="username" autoComplete="username" autoFocus value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter your username" required />
            </div>

            <div className="password-label-row"><label htmlFor="password">Password</label><span>Authorized personnel only</span></div>
            <div className="field-wrap">
              <LockKeyhole size={18} />
              <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required />
              <button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>

            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="sign-in-button" disabled={submitting} type="submit">
              {submitting ? 'Signing in...' : 'Sign in to workspace'} <ArrowRight size={17} />
            </button>
          </form>
          <div className="login-security"><LockKeyhole size={14} /> Secure access · Individual operator accounts</div>
        </div>
        <footer className="login-footer">© {new Date().getFullYear()} MaintainIQ <span>·</span> Maintenance monitoring system</footer>
      </section>
    </main>
  )
}
