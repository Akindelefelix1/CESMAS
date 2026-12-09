import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { authenticateApplicant, type ApplicantSession, type StudyMode } from './applicant-auth'
import { getPublicAdmissionCycle, submitAdmissionApplication, type AdmissionApplication, type PublicAdmissionCycle } from './admissions-api'
import './applicant-access.css'

function PublicLayout({ children, eyebrow, institutionName = 'Cephas University' }: { children: React.ReactNode; eyebrow: string; institutionName?: string }) {
  return <main className="public-access"><header className="public-access-header"><Link className="public-access-brand" to="/"><span><GraduationCap size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>{eyebrow}</span></header><div className="public-access-content">{children}</div><footer className="public-access-footer">{institutionName} · Applicant services</footer></main>
}

export function PublicApplicationPage() {
  const { slug = '' } = useParams()
  const [cycle, setCycle] = useState<PublicAdmissionCycle | null>(null)
  const [loadedSlug, setLoadedSlug] = useState('')
  const cycleLoading = loadedSlug !== slug
  const [submittedApplication, setSubmittedApplication] = useState<AdmissionApplication | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [programme, setProgramme] = useState('')
  const [studyMode, setStudyMode] = useState<StudyMode | ''>('')
  const [previousSchool, setPreviousSchool] = useState('')
  const [qualification, setQualification] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    getPublicAdmissionCycle(slug).then((value) => { if (active) setCycle(value) })
      .catch(() => { if (active) setCycle(null) })
      .finally(() => { if (active) setLoadedSlug(slug) })
    return () => { active = false }
  }, [slug])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!name.trim() || name.trim().length < 3) { setError('Enter your full name.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return }
    if (phone.trim().length < 7 || !programme || !studyMode || !previousSchool.trim() || !qualification.trim()) { setError('Complete all application details before continuing.'); return }
    setSubmitting(true)
    try {
      const application = await submitAdmissionApplication({ slug, name, email, phone, programme, studyMode, previousSchool, qualification })
      setSubmittedApplication(application)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not submit your application. Please try again.')
    } finally { setSubmitting(false) }
  }

  if (cycleLoading) return <PublicLayout eyebrow="PUBLIC APPLICATION"><section className="public-message-card" role="status"><BookOpen size={20}/><h1>Loading application</h1><p>Checking this application link with the institution.</p></section></PublicLayout>
  if (!cycle) return <PublicLayout eyebrow="PUBLIC APPLICATION"><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Application link unavailable</h1><p>This application link may have expired or been copied incorrectly. Please ask the university for a current link.</p><Link className="button secondary" to="/applicant/login">Applicant sign in <ArrowRight size={15}/></Link></section></PublicLayout>
  if (!cycle.isOpen) return <PublicLayout eyebrow={cycle.title}><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Applications are closed</h1><p>The {cycle.title} cycle for {cycle.academicSession} is no longer accepting applications.</p><Link className="button secondary" to="/applicant/login">Applicant sign in <ArrowRight size={15}/></Link></section></PublicLayout>

  return <PublicLayout eyebrow="APPLICATION FORM" institutionName={cycle.institutionName}><div className="public-application-layout"><section className="public-application-intro"><span className="public-eyebrow">{cycle.academicSession} ADMISSIONS</span><h1>Start your application</h1><p>Submit your details securely to the institution's admissions team.</p><div className="public-cycle-card"><div><span>APPLICATION CYCLE</span><b>{cycle.title}</b></div><div><span>APPLICATION DEADLINE</span><b>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))}</b></div><div><span>AVAILABLE PROGRAMMES</span><b>{cycle.programmes.length} programmes</b></div><div><span>STUDY MODES</span><b>{cycle.studyModes.join(' & ')}</b></div></div><div className="public-security-note"><LockKeyhole size={15}/><span>Your application is saved to {cycle.institutionName}'s admissions records.</span></div></section>
    <section className="public-form-card">{submittedApplication ? <><div className="public-form-heading"><span className="public-form-icon"><CheckCircle2 size={17}/></span><div><h2>Application received</h2><p>Your details were submitted to {cycle.title}.</p></div></div><div className="application-fee-summary"><span>Application reference</span><b>{submittedApplication.id}</b><small>{submittedApplication.feeStatus === 'Pending' ? `Fee payment of ${submittedApplication.currency} ${submittedApplication.feeAmount.toLocaleString('en-NG')} is required before review.` : 'No application fee is due.'}</small></div><p className="public-form-footnote">Save this reference and contact the institution's admissions office if you need help.</p></> : <><div className="public-form-heading"><span className="public-form-icon"><UserRound size={17}/></span><div><h2>Applicant details</h2><p>{cycle.feeType === 'Paid' ? `Application fee: ${cycle.currency} ${cycle.feeAmount.toLocaleString('en-NG')}. Payment is required before review.` : 'Complete your details to submit your application.'}</p></div></div><form onSubmit={submit} noValidate>
      <label>Full name<input autoComplete="name" required minLength={3} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label>
      <div className="public-form-row"><label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label><label>Phone number<input autoComplete="tel" type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+234 800 000 0000"/></label></div>
      <label>Programme<select required value={programme} onChange={(event) => setProgramme(event.target.value)}><option value="">Choose a programme</option>{cycle.programmes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Study mode<select required value={studyMode} onChange={(event) => setStudyMode(event.target.value as StudyMode | '')}><option value="">Choose on-site or virtual</option>{cycle.studyModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}</select></label>
      <div className="public-form-row"><label>Previous school<input required value={previousSchool} onChange={(event) => setPreviousSchool(event.target.value)} placeholder="School name"/></label><label>Entry qualification<input required value={qualification} onChange={(event) => setQualification(event.target.value)} placeholder="e.g. WAEC · 8 credits"/></label></div>
      {error && <div className="public-form-error" role="alert">{error}</div>}
      <button className="button primary public-submit" type="submit" disabled={submitting}>{submitting ? 'Submitting application…' : 'Submit application'} <ArrowRight size={15}/></button>
    </form></>}</section></div></PublicLayout>
}

export function ApplicantLoginPage({ onLogin }: { onLogin: (session: ApplicantSession) => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as { email?: string; justCreated?: boolean; paymentCompleted?: boolean } | null
  const [email, setEmail] = useState(routeState?.email ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) { setError('Enter a valid email address and password.'); return }
    setSubmitting(true)
    try {
      const session = await authenticateApplicant(email, password)
      if (!session) { setError('We could not find an account with those details. Check your email and password.'); return }
      onLogin(session)
      navigate('/', { replace: true })
    } catch { setError('We could not sign you in. Please try again.') }
    finally { setSubmitting(false) }
  }

  return <PublicLayout eyebrow="APPLICANT PORTAL"><section className="applicant-login-card"><span className="public-form-icon"><GraduationCap size={18}/></span><span className="public-eyebrow">APPLICANT PORTAL</span><h1>Welcome back</h1><p>Sign in to continue your application and check your admission progress.</p>{routeState?.justCreated && <div className="public-success-message" role="status"><CheckCircle2 size={16}/>{routeState.paymentCompleted ? 'Application fee paid. Your application has been submitted for review.' : 'Account created. Sign in to view your application.'}</div>}<form onSubmit={submit} noValidate><label>Email address<span className="public-input-wrap"><Mail size={15}/><input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></span></label><label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input id="applicant-login-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} aria-controls="applicant-login-password" onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={15}/></button></form><p className="public-form-footnote">Applicant accounts created before this admissions update can sign in here.</p><button className="public-back-link" onClick={() => navigate('/')}><ArrowLeft size={14}/> Back to university portal</button></section></PublicLayout>
}

export type { ApplicantSession }
