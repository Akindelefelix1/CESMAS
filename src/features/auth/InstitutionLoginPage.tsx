import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import { signIn } from './api-auth'
import './institution-onboarding.css'
import '../admissions/applicant-access.css'

export function InstitutionLoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [institutionSlug, setInstitutionSlug] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(email.trim(), password, institutionSlug)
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
        <span>INSTITUTION ADMINISTRATOR</span>
      </header>
      <div className="public-access-content onboarding-content">
        <section className="applicant-login-card institution-login-card">
          <span className="public-form-icon"><Building2 size={18}/></span>
          <span className="public-eyebrow">INSTITUTION PORTAL</span>
          <h1>Welcome back</h1>
          <p>Sign in with the administrator email and password used to register your institution. Add its workspace URL if your email belongs to more than one institution.</p>
          <form onSubmit={submit} noValidate>
            <label>Institution workspace URL (optional)<span className="public-input-wrap"><Building2 size={15}/><input autoComplete="organization" value={institutionSlug} onChange={(event) => setInstitutionSlug(event.target.value)} placeholder="your-institution-slug"/></span></label>
            <label>Email address<span className="public-input-wrap"><Mail size={15}/><input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@institution.edu"/></span></label>
            <label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>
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
