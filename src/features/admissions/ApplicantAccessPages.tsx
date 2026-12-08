import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { authenticateApplicant, completeApplicantApplicationPayment, createApplicantAccount, getActiveApplicationCycle, getApplicationCycle, isApplicationCycleOpen, type ApplicantSession, type StudyMode } from './applicant-auth'
import './applicant-access.css'

function PublicLayout({ children, eyebrow }: { children: React.ReactNode; eyebrow: string }) {
  return <main className="public-access"><header className="public-access-header"><Link className="public-access-brand" to="/"><span><GraduationCap size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>{eyebrow}</span></header><div className="public-access-content">{children}</div><footer className="public-access-footer">Cephas University · Applicant services</footer></main>
}

export function PublicApplicationPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const cycle = getApplicationCycle(slug)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [programme, setProgramme] = useState('')
  const [studyMode, setStudyMode] = useState<StudyMode | ''>('')
  const [previousSchool, setPreviousSchool] = useState('')
  const [qualification, setQualification] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [paymentApplication, setPaymentApplication] = useState<ApplicantSession | null>(null)
  const [paymentProcessing, setPaymentProcessing] = useState(false)

  if (!cycle) return <PublicLayout eyebrow="PUBLIC APPLICATION"><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Application link unavailable</h1><p>This application link may have expired or been copied incorrectly. Please ask the university for a current link.</p><Link className="button secondary" to="/applicant/login">Applicant sign in <ArrowRight size={15}/></Link></section></PublicLayout>
  if (!isApplicationCycleOpen(cycle)) return <PublicLayout eyebrow={cycle.title}><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Applications are closed</h1><p>The {cycle.title} cycle for {cycle.academicSession} is no longer accepting applications.</p><Link className="button secondary" to="/applicant/login">Applicant sign in <ArrowRight size={15}/></Link></section></PublicLayout>

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (name.trim().length < 3) { setError('Enter your full name.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return }
    if (phone.trim().length < 7) { setError('Enter a valid phone number.'); return }
    if (!programme || !studyMode || !previousSchool.trim() || !qualification.trim()) { setError('Complete all application details before continuing.'); return }
    if (password !== confirmPassword) { setError('The passwords do not match.'); return }
    if (password.length < 8) { setError('Choose a password with at least 8 characters.'); return }
    setSubmitting(true)
    try {
      const result = await createApplicantAccount({ name, email, phone, programme, studyMode, previousSchool, qualification, password, cycle })
      if (!result.ok) { setError(result.message); return }
      if (result.application.feeStatus === 'Pending') { setPaymentApplication(result.application); return }
      navigate('/applicant/login', { state: { email: result.application.email, justCreated: true }, replace: true })
    } catch {
      setError('We could not create your account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const payApplicationFee = () => {
    if (!paymentApplication) return
    setPaymentProcessing(true)
    const paidApplication = completeApplicantApplicationPayment(paymentApplication.applicationId)
    if (!paidApplication) { setError('We could not confirm the application fee. Please try again.'); setPaymentProcessing(false); return }
    navigate('/applicant/login', { state: { email: paidApplication.email, justCreated: true, paymentCompleted: true }, replace: true })
  }

  return <PublicLayout eyebrow="APPLICATION FORM"><div className="public-application-layout"><section className="public-application-intro"><span className="public-eyebrow">{cycle.academicSession} ADMISSIONS</span><h1>Start your application</h1><p>Apply to Cephas University. Create an applicant account to save your details and follow your admission progress.</p><div className="public-cycle-card"><div><span>APPLICATION CYCLE</span><b>{cycle.title}</b></div><div><span>APPLICATION DEADLINE</span><b>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))}</b></div><div><span>AVAILABLE PROGRAMMES</span><b>{cycle.programmes.length} programmes</b></div><div><span>STUDY MODES</span><b>{cycle.studyModes.join(' & ')}</b></div></div><div className="public-security-note"><LockKeyhole size={15}/><span>Your applicant account is for tracking this application and receiving admissions updates.</span></div></section>
    <section className="public-form-card">{paymentApplication ? <><div className="public-form-heading"><span className="public-form-icon"><LockKeyhole size={17}/></span><div><h2>Application fee payment</h2><p>Your account is ready. Complete the fee to submit your application for review.</p></div></div><div className="application-fee-summary"><span>{cycle.title}</span><b>{paymentApplication.currency} {paymentApplication.feeAmount.toLocaleString('en-NG')}</b><small>Application fee · {paymentApplication.applicationId}</small></div><div className="public-demo-payment-note"><LockKeyhole size={15}/><span>Demo checkout: no real payment will be processed. In production this step connects to the institution’s payment provider.</span></div>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="button" onClick={payApplicationFee} disabled={paymentProcessing}>{paymentProcessing ? 'Confirming payment…' : `Pay ${paymentApplication.currency} ${paymentApplication.feeAmount.toLocaleString('en-NG')} and submit`} <ArrowRight size={15}/></button><p className="public-form-footnote">Already have an account? <Link to="/applicant/login">Sign in</Link></p></> : <><div className="public-form-heading"><span className="public-form-icon"><UserRound size={17}/></span><div><h2>Create your applicant account</h2><p>{cycle.feeType === 'Paid' ? `Application fee: ${cycle.currency} ${cycle.feeAmount.toLocaleString('en-NG')}. Payment is required before review.` : 'Complete your details to submit a free application.'}</p></div></div><form onSubmit={submit} noValidate>
      <label>Full name<input autoComplete="name" required minLength={3} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label>
      <div className="public-form-row"><label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label><label>Phone number<input autoComplete="tel" type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+234 800 000 0000"/></label></div>
      <label>Programme<select required value={programme} onChange={(event) => setProgramme(event.target.value)}><option value="">Choose a programme</option>{cycle.programmes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Study mode<select required value={studyMode} onChange={(event) => setStudyMode(event.target.value as StudyMode | '')}><option value="">Choose on-site or virtual</option>{cycle.studyModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}</select></label>
      <div className="public-form-row"><label>Previous school<input required value={previousSchool} onChange={(event) => setPreviousSchool(event.target.value)} placeholder="School name"/></label><label>Entry qualification<input required value={qualification} onChange={(event) => setQualification(event.target.value)} placeholder="e.g. WAEC · 8 credits"/></label></div>
      <div className="public-form-row"><label>Password<input autoComplete="new-password" type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/></label><label>Confirm password<input autoComplete="new-password" type="password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter password again"/></label></div>
      {error && <div className="public-form-error" role="alert">{error}</div>}
      <button className="button primary public-submit" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account and apply'} <ArrowRight size={15}/></button>
      <p className="public-form-footnote">Already started an application? <Link to="/applicant/login">Sign in</Link></p>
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
  const activeCycle = getActiveApplicationCycle()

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
    } catch {
      setError('We could not sign you in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return <PublicLayout eyebrow="APPLICANT PORTAL"><section className="applicant-login-card"><span className="public-form-icon"><GraduationCap size={18}/></span><span className="public-eyebrow">APPLICANT PORTAL</span><h1>Welcome back</h1><p>Sign in to continue your application and check your admission progress.</p>{routeState?.justCreated && <div className="public-success-message" role="status"><CheckCircle2 size={16}/>{routeState.paymentCompleted ? 'Application fee paid. Your application has been submitted for review.' : 'Account created. Sign in to view your application.'}</div>}<form onSubmit={submit} noValidate><label>Email address<span className="public-input-wrap"><Mail size={15}/><input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></span></label><label>Password<span className="public-input-wrap"><LockKeyhole size={15}/><input id="applicant-login-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} aria-controls="applicant-login-password" onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={15}/></button></form><p className="public-form-footnote">{activeCycle ? <>New applicant? <Link to={`/apply/${activeCycle.slug}`}>Start an application</Link></> : 'Applications are currently closed.'}</p><p className="public-form-footnote">Institution administrator? <Link to="/institution/onboarding">Register your institution</Link></p><button className="public-back-link" onClick={() => navigate('/')}><ArrowLeft size={14}/> Back to university portal</button></section></PublicLayout>
}

export type { ApplicantSession }
