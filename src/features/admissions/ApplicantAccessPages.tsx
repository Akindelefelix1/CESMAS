import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, LockKeyhole, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { StudyMode } from './applicant-auth'
import { getPublicAdmissionCycle, loadPublicApplicationPaymentStatus, lookupPublicAdmissionApplication, startAdmissionPayment, submitAdmissionApplication, type AdmissionApplication, type PublicAdmissionCycle, type PublicApplicationPaymentStatus } from './admissions-api'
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
  const [paying, setPaying] = useState(false)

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
    if (!cycle) { setError('This application cycle is unavailable.'); return }
    if (!name.trim() || name.trim().length < 3) { setError('Enter your full name.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return }
    if (phone.trim().length < 7 || !programme || !studyMode || (cycle.requiredFields.includes('previousSchool') && !previousSchool.trim()) || (cycle.requiredFields.includes('qualification') && !qualification.trim())) { setError('Complete all required application details before continuing.'); return }
    setSubmitting(true)
    try {
      const application = await submitAdmissionApplication({ slug, name, email, phone, programme, studyMode, previousSchool, qualification })
      setSubmittedApplication(application)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not submit your application. Please try again.')
    } finally { setSubmitting(false) }
  }

  const payApplicationFee = async () => {
    if (!submittedApplication) return
    setError(''); setPaying(true)
    try {
      const checkout = await startAdmissionPayment(submittedApplication.id, submittedApplication.email)
      window.location.assign(checkout.checkoutUrl)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start application fee payment.') }
    finally { setPaying(false) }
  }

  if (cycleLoading) return <PublicLayout eyebrow="PUBLIC APPLICATION"><section className="public-message-card" role="status"><BookOpen size={20}/><h1>Loading application</h1><p>Checking this application link with the institution.</p></section></PublicLayout>
  if (!cycle) return <PublicLayout eyebrow="PUBLIC APPLICATION"><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Application link unavailable</h1><p>This application link may have expired or been copied incorrectly. Please ask the university for a current link.</p><Link className="button secondary" to="/applicant/login">Applicant status information <ArrowRight size={15}/></Link></section></PublicLayout>
  if (!cycle.isOpen) return <PublicLayout eyebrow={cycle.title}><section className="public-message-card"><span className="public-state-icon"><BookOpen size={20}/></span><h1>Applications are closed</h1><p>The {cycle.title} cycle for {cycle.academicSession} is no longer accepting applications.</p><Link className="button secondary" to="/applicant/login">Applicant status information <ArrowRight size={15}/></Link></section></PublicLayout>

  return <PublicLayout eyebrow="APPLICATION FORM" institutionName={cycle.institutionName}><div className="public-application-layout"><section className="public-application-intro"><span className="public-eyebrow">{cycle.academicSession} ADMISSIONS</span><h1>Start your application</h1><p>Submit your details securely to the institution's admissions team.</p><div className="public-cycle-card"><div><span>APPLICATION CYCLE</span><b>{cycle.title}</b></div><div><span>APPLICATION DEADLINE</span><b>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))}</b></div><div><span>AVAILABLE PROGRAMMES</span><b>{cycle.programmes.length} programmes</b></div><div><span>STUDY MODES</span><b>{cycle.studyModes.join(' & ')}</b></div></div><div className="public-security-note"><LockKeyhole size={15}/><span>Your application is saved to {cycle.institutionName}'s admissions records.</span></div></section>
    <section className="public-form-card">{submittedApplication ? <><div className="public-form-heading"><span className="public-form-icon"><CheckCircle2 size={17}/></span><div><h2>Application received</h2><p>Your details were submitted to {cycle.title}.</p></div></div><div className="application-fee-summary"><span>Application reference</span><b>{submittedApplication.id}</b><small>{submittedApplication.feeStatus === 'Pending' ? `Fee payment of ${submittedApplication.currency} ${submittedApplication.feeAmount.toLocaleString('en-NG')} is required before review.` : 'No application fee is due.'}</small></div>{error && <div className="public-form-error" role="alert">{error}</div>}{submittedApplication.feeStatus === 'Pending' && <button className="button primary public-submit" type="button" disabled={paying} onClick={() => void payApplicationFee()}>{paying ? 'Connecting to Flutterwave…' : 'Pay application fee'} <ArrowRight size={15}/></button>}<p className="public-form-footnote">Save this reference for your records.</p></> : <><div className="public-form-heading"><span className="public-form-icon"><UserRound size={17}/></span><div><h2>Applicant details</h2><p>{cycle.feeType === 'Paid' ? `Application fee: ${cycle.currency} ${cycle.feeAmount.toLocaleString('en-NG')}. Payment is required before review.` : 'Complete your details to submit your application.'}</p></div></div><form onSubmit={submit} noValidate>
      <label>Full name<input autoComplete="name" required minLength={3} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label>
      <div className="public-form-row"><label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label><label>Phone number<input autoComplete="tel" type="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+234 800 000 0000"/></label></div>
      <label>Programme<select required value={programme} onChange={(event) => setProgramme(event.target.value)}><option value="">Choose a programme</option>{cycle.programmes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Study mode<select required value={studyMode} onChange={(event) => setStudyMode(event.target.value as StudyMode | '')}><option value="">Choose on-site or virtual</option>{cycle.studyModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}</select></label>
      <div className="public-form-row"><label>Previous school<span className="public-field-optional">{cycle.requiredFields.includes('previousSchool') ? 'Required' : 'Optional'}</span><input required={cycle.requiredFields.includes('previousSchool')} value={previousSchool} onChange={(event) => setPreviousSchool(event.target.value)} placeholder="School name"/></label><label>Entry qualification<span className="public-field-optional">{cycle.requiredFields.includes('qualification') ? 'Required' : 'Optional'}</span><input required={cycle.requiredFields.includes('qualification')} value={qualification} onChange={(event) => setQualification(event.target.value)} placeholder="e.g. WAEC · 8 credits"/></label></div>
      {error && <div className="public-form-error" role="alert">{error}</div>}
      <button className="button primary public-submit" type="submit" disabled={submitting}>{submitting ? 'Submitting application…' : 'Submit application'} <ArrowRight size={15}/></button>
    </form></>}</section></div></PublicLayout>
}

export function PublicPaymentResultPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const reference = searchParams.get('reference') ?? ''
  const [paymentError, setPaymentError] = useState('')
  const [email, setEmail] = useState('')
  const [paying, setPaying] = useState(false)
  const [lookup, setLookup] = useState<{ reference: string; status?: PublicApplicationPaymentStatus; error?: string } | null>(null)
  const checking = Boolean(reference) && lookup?.reference !== reference
  const lookupStatus = lookup?.reference === reference ? lookup.status ?? null : null
  const lookupError = lookup?.reference === reference ? lookup.error ?? '' : ''

  useEffect(() => {
    if (!reference) return
    let active = true
    void loadPublicApplicationPaymentStatus(reference).then((result) => { if (active) setLookup({ reference, status: result }) })
      .catch((cause: unknown) => { if (active) { const message = cause instanceof Error ? cause.message : 'Could not confirm application payment status.'; setLookup({ reference, error: message }) } })
    return () => { active = false }
  }, [reference])

  const retryPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reference || !email.trim()) return
    setPaying(true); setPaymentError('')
    try { const checkout = await startAdmissionPayment(reference, email); window.location.assign(checkout.checkoutUrl) }
    catch (cause) { setPaymentError(cause instanceof Error ? cause.message : 'Could not start application fee payment.') }
    finally { setPaying(false) }
  }

  return <PublicLayout eyebrow="APPLICATION PAYMENT"><section className="public-message-card" role={checking ? 'status' : undefined}><span className="public-state-icon"><CheckCircle2 size={20}/></span><h1>{checking ? 'Checking payment' : lookupStatus?.feeStatus === 'Paid' ? 'Payment confirmed' : 'Payment not completed'}</h1><p>{checking ? 'Confirming your payment directly with the institution records.' : paymentError || lookupError || (!reference ? 'The payment callback did not include an application reference.' : lookupStatus?.feeStatus === 'Paid' ? `The application fee for ${lookupStatus.id} has been verified.` : 'Your application remains saved. Complete payment to begin admissions review.')}</p>{reference && <div className="application-fee-summary"><span>Application reference</span><b>{reference}</b>{lookupStatus && <small>{lookupStatus.feeStatus === 'Paid' ? 'Paid' : `${lookupStatus.currency} ${lookupStatus.feeAmount.toLocaleString('en-NG')} due`}</small>}</div>}{!checking && lookupStatus?.feeStatus === 'Pending' && <form onSubmit={retryPayment}><label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email used on the application"/></label><button className="button primary public-submit" type="submit" disabled={paying}>{paying ? 'Connecting to Flutterwave…' : 'Try payment again'} <ArrowRight size={15}/></button></form>}{!checking && lookupStatus?.feeStatus === 'Paid' && <button className="button secondary" onClick={() => navigate('/applicant/login')}>Applicant information</button>}<Link className="public-back-link" to="/">Back to university portal</Link></section></PublicLayout>
}

export function ApplicantLoginPage() {
  const [application, setApplication] = useState<AdmissionApplication | null>(null)
  const [reference, setReference] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [paying, setPaying] = useState(false)
  const lookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setError(''); setApplication(null)
    try { setApplication(await lookupPublicAdmissionApplication(reference.trim(), email.trim())) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not find this application.') }
    finally { setLoading(false) }
  }
  const pay = async () => {
    if (!application) return
    setPaying(true); setError('')
    try { const checkout = await startAdmissionPayment(application.id, email.trim()); window.location.assign(checkout.checkoutUrl) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start application fee payment.') }
    finally { setPaying(false) }
  }
  return <PublicLayout eyebrow="APPLICANT PORTAL"><section className="applicant-login-card"><span className="public-form-icon"><GraduationCap size={18}/></span><span className="public-eyebrow">APPLICANT PORTAL</span><h1>Check application status</h1><p>Enter the application reference and email address used to submit your application.</p><form onSubmit={lookup} noValidate><label>Application reference<span className="public-input-wrap"><BookOpen size={15}/><input required value={reference} onChange={(event) => setReference(event.target.value)} placeholder="APP/27/…" autoComplete="off"/></span></label><label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="submit" disabled={loading}>{loading ? 'Checking application…' : 'Check status'} <ArrowRight size={15}/></button></form>{application && <div className="application-fee-summary"><span>{application.cycleTitle} · {application.academicSession}</span><b>{application.status}</b><small>{application.name} · {application.programme} · Submitted {application.submitted}</small>{application.feeStatus === 'Pending' && <><small>Fee due: {application.currency} {application.feeAmount.toLocaleString('en-NG')}</small><button className="button primary public-submit" type="button" disabled={paying} onClick={() => void pay()}>{paying ? 'Connecting to Flutterwave…' : 'Pay application fee'} <ArrowRight size={15}/></button></>}{application.feeStatus === 'Paid' && <small>Application fee paid and verified.</small>}</div>}<Link className="public-back-link" to="/">Back to university portal</Link></section></PublicLayout>
}
