import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { signIn } from './api-auth'
import './institution-onboarding.css'
import '../admissions/applicant-access.css'

export function InstitutionLoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const cleanEmail = email.trim()
    if (!cleanEmail) { setError('Enter your email address.'); return }
    const emailField = event.currentTarget.elements.namedItem('email')
    if (emailField instanceof HTMLInputElement && !emailField.validity.valid) { setError('Enter a valid email address.'); return }
    if (!password) { setError('Enter your password.'); return }
    if (password.length < 8) { setError('Password must contain at least 8 characters.'); return }
    if (password.length > 1024) { setError('Password must be no longer than 1024 characters.'); return }
    setBusy(true)
    try {
      await signIn(cleanEmail, password, rememberMe)
      onLogin()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="public-access institution-onboarding">
      <header className="public-access-header">
        <Link className="public-access-brand" to="/"><span><Building2 size={19}/></span><b>cephas <small>HIGHERED</small></b></Link>
        <span>INSTITUTION MEMBER</span>
      </header>
      <div className="public-access-content onboarding-content">
        <section className="applicant-login-card institution-login-card">
          <span className="public-form-icon"><Building2 size={18}/></span>
          <span className="public-eyebrow">INSTITUTION PORTAL</span>
          <h1>Welcome back</h1>
          <p>Sign in with the email address and password for your institution account.</p>
          <form onSubmit={submit} noValidate>
            <label>Email address<span className="public-input-wrap"><Mail size={15}/><input name="email" autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@institution.edu"/></span></label>
            <label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input name="password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required minLength={8} maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>
            <Link className="institution-forgot-password" to="/institution/forgot-password">Forgot password?</Link>
            <label className="institution-remember-me"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)}/> Keep me signed in on this device</label>
            {error && <div className="public-form-error" role="alert">{error}</div>}
            <button className="button primary public-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15}/></button>
          </form>
          <p className="public-form-footnote">Institution administrator? <Link to="/institution/onboarding">Register your institution</Link></p>
          <Link className="public-back-link" to="/"><ArrowLeft size={14}/> Back to university portal</Link>
        </section>
      </div>
    </main>
  )
}
