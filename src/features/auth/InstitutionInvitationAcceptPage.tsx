import { useState, type FormEvent } from 'react'
import { ArrowRight, Building2, LockKeyhole, UserRound } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { acceptInstitutionInvitation } from './institution-members'
import './institution-onboarding.css'
import '../admissions/applicant-access.css'

export default function InstitutionInvitationAcceptPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('')
    if (!token) { setError('This invitation link is missing its secure token. Ask your institution administrator to send another.'); return }
    if (password !== confirm) { setError('The passwords do not match.'); return }
    setBusy(true)
    try { await acceptInstitutionInvitation(token, name, password); toast.success('Your institution account is ready.'); navigate('/', { replace: true }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not accept this invitation.') }
    finally { setBusy(false) }
  }
  return <main className="public-access institution-onboarding"><header className="public-access-header"><Link className="public-access-brand" to="/institution/login"><span><Building2 size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>INSTITUTION MEMBER INVITATION</span></header><div className="public-access-content onboarding-content"><section className="applicant-login-card institution-login-card"><span className="public-form-icon"><UserRound size={18}/></span><span className="public-eyebrow">JOIN YOUR INSTITUTION</span><h1>Set up your account</h1><p>Complete your invitation to join the institution workspace.</p><form onSubmit={submit} noValidate><label>Full name<span className="public-input-wrap"><UserRound size={15}/><input autoComplete="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name"/></span></label><label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input autoComplete="new-password" type="password" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 12 characters"/></span></label><label>Confirm password<span className="public-input-wrap"><LockKeyhole size={15}/><input autoComplete="new-password" type="password" required minLength={12} value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Enter your password again"/></span></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" disabled={busy} type="submit">{busy ? 'Setting up account…' : 'Accept invitation'} <ArrowRight size={15}/></button></form></section></div></main>
}
