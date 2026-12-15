import { useState, type FormEvent } from 'react'
import { ArrowRight, Building2, Eye, EyeOff, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { normalizeEmailAddress } from '@/shared/normalizeEmailAddress'
import { PasswordMatchFeedback } from '@/shared/PasswordMatchFeedback'
import { getLastInstitutionId, requestInstitutionPasswordReset, resetInstitutionPassword } from './api-auth'
import { requestApplicantPasswordReset, resetApplicantPassword } from '../admissions/applicant-account-api'
import '../admissions/applicant-access.css'
import './institution-onboarding.css'

type Audience = 'institution' | 'student' | 'applicant'

export function PasswordResetPage({ audience }: { audience: Audience }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [complete, setComplete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [institutionId] = useState(getLastInstitutionId)
  const institutionalAccount = audience !== 'applicant'
  const student = audience === 'student'
  const loginPath = audience === 'institution' ? '/institution/login' : student ? '/student/login' : '/applicant/login'
  const Icon = audience === 'institution' ? Building2 : GraduationCap

  const submitEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (institutionalAccount) await requestInstitutionPasswordReset(email, institutionId)
      else await requestApplicantPasswordReset(email)
      setEmail(normalizeEmailAddress(email)); setCodeSent(true)
      setNotice('If an account matches that email, a reset code has been sent. Check your inbox and spam folder.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not request a password reset.') }
    finally { setBusy(false) }
  }

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    if (password !== confirmPassword) { setError('Passwords do not match.'); return }
    setBusy(true)
    try {
      if (institutionalAccount) await resetInstitutionPassword(email, code.trim(), password, institutionId)
      else await resetApplicantPassword(email, code.trim(), password)
      setComplete(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not reset your password.') }
    finally { setBusy(false) }
  }

  const resendCode = async () => {
    setBusy(true); setError(''); setNotice('')
    try {
      if (institutionalAccount) await requestInstitutionPasswordReset(email, institutionId)
      else await requestApplicantPasswordReset(email)
      setCode('')
      setNotice('If an account matches that email, a reset code has been sent. Check your inbox and spam folder.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not request another reset code.') }
    finally { setBusy(false) }
  }

  return <main className={`public-access ${institutionalAccount ? 'institution-onboarding' : ''}`}>
    <header className="public-access-header"><Link className="public-access-brand" to={loginPath}><span><Icon size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>{student ? 'STUDENT ACCESS' : audience === 'institution' ? 'INSTITUTION MEMBER' : 'APPLICANT ACCOUNT'}</span></header>
    <div className={`public-access-content ${institutionalAccount ? 'onboarding-content' : ''}`}>
      <section className="applicant-login-card institution-login-card" aria-busy={busy}>
        <span className="public-form-icon"><Icon size={18}/></span>
        <span className="public-eyebrow">{student ? 'STUDENT PORTAL' : audience === 'institution' ? 'INSTITUTION PORTAL' : 'APPLICANT ACCOUNT'}</span>
        <h1>{complete ? 'Password updated' : codeSent ? 'Choose a new password' : 'Forgot password?'}</h1>
        <p>{complete ? 'Your password has been changed. Sign in with your new password.' : codeSent ? `Enter the six-digit code sent to ${email}, then set a new password.` : 'Enter the email address on your account and we’ll send you a password reset code.'}</p>
        {complete ? <Link className="button primary public-submit" to={loginPath}>Return to sign in <ArrowRight size={15}/></Link> : !codeSent ? <form onSubmit={submitEmail} noValidate>
          <label>Email address<span className="public-input-wrap"><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></span></label>
          {error && <div className="public-form-error" role="alert">{error}</div>}
          <button className="button primary public-submit" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send reset code'} <ArrowRight size={15}/></button>
        </form> : <form onSubmit={submitPassword} noValidate>
          <label>Verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code"/></label>
          <label>New password<span className="public-input-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={1024} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>
          <label>Confirm new password<span className="public-input-wrap"><input type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={1024} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password"/><button className="public-password-toggle" type="button" aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((value) => !value)}>{showConfirmPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span><PasswordMatchFeedback password={password} confirmation={confirmPassword}/></label>
          {notice && <div className="applicant-verification-notice" role="status">{notice}</div>}
          {error && <div className="public-form-error" role="alert">{error}</div>}
          <button className="button primary public-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Updating password…' : 'Reset password'} <ArrowRight size={15}/></button>
          <button className="text-link applicant-back-action" type="button" disabled={busy} onClick={() => void resendCode()}>Send another code</button>
          <button className="text-link applicant-back-action" type="button" disabled={busy} onClick={() => { setCodeSent(false); setCode(''); setError(''); setNotice('') }}>Use a different email address</button>
        </form>}
        {!complete && <Link className="public-back-link" to={loginPath}>Back to sign in</Link>}
      </section>
    </div>
  </main>
}
