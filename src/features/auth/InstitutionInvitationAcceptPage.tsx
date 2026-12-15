import { useState, type FormEvent } from 'react'
import { ArrowRight, Building2, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PasswordMatchFeedback } from '@/shared/PasswordMatchFeedback'
import { acceptInstitutionInvitation } from './institution-members'
import './institution-onboarding.css'
import '../admissions/applicant-access.css'

export default function InstitutionInvitationAcceptPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const isStudentSetup = location.pathname === '/student/activate'
  const token = params.get('token') ?? ''
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('')
    if (!token) { setError('This secure setup link is missing its token. Contact your institution to request another.'); return }
    if (!isStudentSetup && name.trim().length < 2) { setError('Enter your full name.'); return }
    if (password.length < 8) { setError('Password must contain at least 8 characters.'); return }
    if (password.length > 1024) { setError('Password must be no longer than 1024 characters.'); return }
    if (password !== confirm) { setError('The passwords do not match.'); return }
    setBusy(true)
    try { await acceptInstitutionInvitation(token, name, password); toast.success(isStudentSetup ? 'Your student portal account is ready.' : 'Your institution account is ready.'); navigate('/', { replace: true }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not set up this account.') }
    finally { setBusy(false) }
  }
  return <main className="public-access institution-onboarding"><header className="public-access-header"><Link className="public-access-brand" to={isStudentSetup ? '/student/login' : '/institution/login'}><span><Building2 size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>{isStudentSetup ? 'STUDENT PORTAL ACCOUNT' : 'INSTITUTION MEMBER INVITATION'}</span></header><div className="public-access-content onboarding-content"><section className="applicant-login-card institution-login-card"><span className="public-form-icon"><UserRound size={18}/></span><span className="public-eyebrow">{isStudentSetup ? 'STUDENT ACCESS' : 'JOIN YOUR INSTITUTION'}</span><h1>{isStudentSetup ? 'Set your student password' : 'Set up your account'}</h1><p>{isStudentSetup ? 'Choose a password to access your student portal. You can reset it at any time.' : 'Complete your invitation to join the institution workspace.'}</p><form onSubmit={submit} noValidate>{!isStudentSetup && <label>Full name<span className="public-input-wrap"><UserRound size={15}/><input autoComplete="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name"/></span></label>}<label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input autoComplete="new-password" type={showPassword ? 'text' : 'password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label><label>Confirm password<span className="public-input-wrap"><LockKeyhole size={15}/><input autoComplete="new-password" type={showConfirm ? 'text' : 'password'} required minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Enter your password again"/><button className="public-password-toggle" type="button" aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirm} onClick={() => setShowConfirm((visible) => !visible)}>{showConfirm ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span><PasswordMatchFeedback password={password} confirmation={confirm}/></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" disabled={busy} type="submit">{busy ? 'Setting up account...' : isStudentSetup ? 'Open student portal' : 'Accept invitation'} <ArrowRight size={15}/></button></form>{isStudentSetup && <p className="institution-login-footnote">Already set up? <Link to="/student/login">Sign in</Link></p>}</section></div></main>
}
