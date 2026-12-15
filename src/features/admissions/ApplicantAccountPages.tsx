import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Download, Eye, EyeOff, FileText, GraduationCap, LogOut, RefreshCw, Upload, X } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { activateAcceptedStudentAccount, clearApplicantAuth, getApplicantAuth, loadApplicantApplications, loginApplicantAccount, registerApplicantAccount, resendApplicantAccountVerification, signOutApplicant, verifyApplicantAccount } from './applicant-account-api'
import { normalizeEmailAddress } from '@/shared/normalizeEmailAddress'
import { PasswordMatchFeedback } from '@/shared/PasswordMatchFeedback'
import { clearApiAuth, getApiAuth, signIn } from '@/features/auth/api-auth'
import { loadApplicantAdmissionDocument, loadStudentApplications, startAdmissionPayment, uploadRequestedAdmissionDocument, type AdmissionApplication } from './admissions-api'
import './applicant-access.css'

function ApplicantLayout({ children, eyebrow = 'APPLICANT PORTAL' }: { children: React.ReactNode; eyebrow?: string }) {
  return <main className="public-access"><header className="public-access-header"><Link className="public-access-brand" to="/applicant/portal"><span><GraduationCap size={19}/></span><b>cephas <small>HIGHERED</small></b></Link><span>{eyebrow}</span></header><div className="public-access-content applicant-portal-content">{children}</div><footer className="public-access-footer">CESMAS · Applicant services</footer></main>
}

export function ApplicantAccountSetup({ onAuthenticated, initialName = '', initialEmail = '', embedded = false, afterLogin = '/applicant/portal' }: { onAuthenticated: (session: NonNullable<ReturnType<typeof getApplicantAuth>>) => void; initialName?: string; initialEmail?: string; embedded?: boolean; afterLogin?: string }) {
  const [name, setName] = useState(initialName)
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [code, setCode] = useState('')
  const [verificationPending, setVerificationPending] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const Heading = embedded ? 'h2' : 'h1'
  const register = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    if (password !== confirmPassword) { setError('Passwords do not match.'); setBusy(false); return }
    const normalizedEmail = normalizeEmailAddress(email)
    try { await registerApplicantAccount(name.trim(), normalizedEmail, password); setEmail(normalizedEmail); setVerificationPending(true) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create applicant account.') }
    finally { setBusy(false) }
  }
  const verify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try { const session = await verifyApplicantAccount(normalizeEmailAddress(email), code.trim()); onAuthenticated(session) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not verify applicant account.') }
    finally { setBusy(false) }
  }
  const resend = async () => { setBusy(true); setError(''); setNotice(''); try { await resendApplicantAccountVerification(normalizeEmailAddress(email)); setNotice('A new verification code was sent.') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not resend the verification code.') } finally { setBusy(false) } }
  return <div className={embedded ? 'applicant-account-setup' : 'public-form-card applicant-account-card'} aria-busy={busy}><div className="public-form-heading"><span className="public-form-icon"><GraduationCap size={17}/></span><div><Heading>{verificationPending ? 'Verify your email' : 'Create your applicant account'}</Heading><p>{verificationPending ? `Enter the six-digit code sent to ${email}.` : 'Create and verify your account before submitting your application.'}</p></div></div>{verificationPending ? <form onSubmit={verify} noValidate><label>Email address<input type="email" required value={email} readOnly/></label><label>Verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code"/></label>{error && <div className="public-form-error" role="alert">{error}</div>}{notice && <div className="applicant-verification-notice" role="status">{notice}</div>}<button className="button primary public-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying account…' : 'Verify and continue'} <ArrowRight size={15}/></button><button className="text-link applicant-back-action" type="button" disabled={busy} onClick={() => void resend()}>Resend verification code</button><button className="text-link applicant-back-action" type="button" disabled={busy} onClick={() => { setVerificationPending(false); setCode(''); setError(''); setNotice('') }}>Use a different email address</button></form> : <form onSubmit={register} noValidate><label>Full name<input autoComplete="name" required minLength={3} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label><label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label><label>Password<span className="public-input-wrap"><input autoComplete="new-password" type={showPassword ? 'text' : 'password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span><small className="applicant-password-hint">Use at least 8 characters. Your password is stored securely.</small></label><label>Confirm password<span className="public-input-wrap"><input autoComplete="new-password" type={showConfirmPassword ? 'text' : 'password'} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password"/><button className="public-password-toggle" type="button" aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((visible) => !visible)}>{showConfirmPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span><PasswordMatchFeedback password={password} confirmation={confirmPassword}/></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <ArrowRight size={15}/></button><p className="applicant-account-switch">Already have an account? <Link to={`/applicant/login?returnTo=${encodeURIComponent(afterLogin)}`}>Sign in</Link></p></form>}</div>
}

export function ApplicantLoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await loginApplicantAccount(email.trim(), password); const returnTo = searchParams.get('returnTo'); navigate(returnTo?.startsWith('/apply/') && !returnTo.startsWith('//') ? returnTo : '/applicant/portal', { replace: true }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not sign in.') }
    finally { setBusy(false) }
  }
  return <ApplicantLayout><section className="applicant-login-card" aria-busy={busy}><span className="public-form-icon"><GraduationCap size={18}/></span><span className="public-eyebrow">APPLICANT ACCOUNT</span><h1>Sign in to track progress</h1><p>Use your verified email address and password to view your applications.</p><form onSubmit={submit} noValidate><label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label><label>Password<span className="public-input-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label>{error && <div className="public-form-error" role="alert">{error}</div>}<button className="button primary public-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15}/></button></form><p className="applicant-account-switch">Forgot your password? <Link to="/applicant/forgot-password">Reset it</Link></p><p className="applicant-account-switch">New applicant? <Link to="/applicant/register">Create an account</Link></p><p className="public-form-footnote">You’ll stay signed in for up to 24 hours.</p></section></ApplicantLayout>
}

export function StudentLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [institutions, setInstitutions] = useState<{ id: string; name: string }[]>([])
  const [selectedInstitutionId, setSelectedInstitutionId] = useState('')
  const [hasApplicantSession, setHasApplicantSession] = useState(Boolean(getApplicantAuth()))
  useEffect(() => {
    if (getApiAuth()?.user.role === 'Student') { navigate('/', { replace: true }); return }
    if (!getApplicantAuth()) return
    void activateAcceptedStudentAccount().then((result) => {
      if (result.activated) navigate('/', { replace: true })
      else { setInstitutions(result.institutions); setSelectedInstitutionId(result.institutions[0]?.id ?? '') }
    }).catch((cause: unknown) => {
      const message = cause instanceof Error ? cause.message : 'Your admission is not accepted yet.'
      if (/not been accepted/i.test(message)) navigate('/applicant/portal', { replace: true })
      else { if (!getApplicantAuth()) setHasApplicantSession(false); setError(message) }
    })
  }, [navigate])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      if (hasApplicantSession) {
        const result = await activateAcceptedStudentAccount(selectedInstitutionId || undefined)
        if (result.activated) navigate('/', { replace: true })
        else { setInstitutions(result.institutions); setSelectedInstitutionId(result.institutions[0]?.id ?? '') }
        return
      }
      const session = await signIn(email.trim(), password)
      if (session.user.role !== 'Student') { clearApiAuth(); throw new Error('This account is not enabled for student access. Sign in with your applicant account to track your application.') }
      navigate('/', { replace: true })
    } catch (cause) {
      if (!getApplicantAuth()) setHasApplicantSession(false)
      setError(cause instanceof Error ? cause.message : 'Could not sign in.')
    } finally { setBusy(false) }
  }
  return <ApplicantLayout eyebrow="STUDENT & APPLICANT ACCESS"><section className="applicant-login-card" aria-busy={busy}>
    <span className="public-form-icon"><GraduationCap size={18}/></span>
    <span className="public-eyebrow">STUDENT ACCESS</span>
    <h1>Sign in to CESMAS</h1>
    <p>Use your student account to open the full student portal. Applicants can sign in to track admission progress.</p>
    <form onSubmit={submit} noValidate>
      {institutions.length > 0 && <label>Choose your institution<select required value={selectedInstitutionId} onChange={(event) => setSelectedInstitutionId(event.target.value)}>{institutions.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}</option>)}</select></label>}
      {!hasApplicantSession && <><label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"/></label>
      <label>Password<span className="public-input-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password"/><button className="public-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></span></label></>}
      {error && <div className="public-form-error" role="alert">{error}</div>}
      <button className="button primary public-submit" type="submit" disabled={busy || (institutions.length > 1 && !selectedInstitutionId)}>{busy ? 'Signing in…' : institutions.length ? 'Continue to student portal' : 'Sign in'} <ArrowRight size={15}/></button>
    </form>
    <p className="applicant-account-switch">Forgot your password? <Link to="/student/forgot-password">Reset it</Link></p>
    <p className="applicant-account-switch">Applicant tracking? <Link to="/applicant/login">Sign in to your applicant account</Link></p>
    <p className="public-form-footnote">You’ll stay signed in for up to 24 hours. When your admission is accepted, use your verified applicant account here to activate student portal access.</p>
  </section></ApplicantLayout>
}

export function ApplicantRegisterPage() {
  const navigate = useNavigate()
  return <ApplicantLayout><ApplicantAccountSetup onAuthenticated={() => navigate('/applicant/portal', { replace: true })}/></ApplicantLayout>
}

export function StudentApplicationPage() {
  const [applications, setApplications] = useState<AdmissionApplication[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void loadStudentApplications().then((loaded) => { if (active) setApplications(loaded) }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load your admission status.') }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [])
  const user = getApiAuth()?.user
  return <ApplicantLayout eyebrow="STUDENT PORTAL"><section className="applicant-portal-card" aria-busy={busy}>
    <header className="applicant-portal-heading"><div><span className="public-eyebrow">ADMISSION HISTORY</span><h1>Your application</h1><p>{user?.name} · {user?.email}</p></div><Link className="button secondary small" to="/">Student dashboard <ArrowRight size={14}/></Link></header>
    {error && <div className="public-form-error" role="alert">{error}</div>}
    {busy ? <p className="applicant-portal-empty" role="status">Loading your admission status…</p> : applications.length ? <div className="applicant-application-list">{applications.map((application) => <article className="applicant-application-row" key={application.id}>
      <div><b>{application.cycleTitle}</b><span>{application.programme} · {application.academicSession}</span><small>Reference {application.id} · Submitted {application.submitted}</small></div>
      <div><strong className={'badge ' + (application.status === 'Accepted' ? 'success' : application.status === 'Under review' || application.status === 'Payment required' ? 'pending' : 'neutral')}>{application.status}</strong><small>{application.feeStatus === 'Paid' ? 'Fee paid' : application.feeStatus === 'Pending' ? 'Fee due: ' + application.currency + ' ' + application.feeAmount.toLocaleString('en-NG') : 'No application fee'}</small></div>
    </article>)}</div> : <div className="applicant-portal-empty">No application history is linked to this student account.</div>}
  </section></ApplicantLayout>
}

function ApplicantApplicationDetails({ application, onUpdated }: { application: AdmissionApplication; onUpdated: (application: AdmissionApplication) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<{ url: string; fileName: string; contentType: string } | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewError, setPreviewError] = useState('')

  useEffect(() => {
    if (!preview) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPreview(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { window.removeEventListener('keydown', closeOnEscape); URL.revokeObjectURL(preview.url) }
  }, [preview])

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!file) { setError('Choose a PDF, JPG, or PNG file to upload.'); return }
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a PDF, JPG, or PNG file smaller than 10 MB.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = await uploadRequestedAdmissionDocument(application.id, file)
      onUpdated(updated)
      setFile(null)
      setNotice('Document uploaded. Your application is back under review.')
      const input = document.getElementById(`requested-document-${application.id}`) as HTMLInputElement | null
      if (input) input.value = ''
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not upload the requested document.') }
    finally { setBusy(false) }
  }

  const openPreview = async () => {
    setPreviewBusy(true); setPreviewError('')
    try {
      const result = await loadApplicantAdmissionDocument(application.id)
      const url = URL.createObjectURL(result.blob)
      setPreview({ url, fileName: result.fileName, contentType: result.contentType })
    } catch (cause) { setPreviewError(cause instanceof Error ? cause.message : 'Could not open the document.') }
    finally { setPreviewBusy(false) }
  }

  const detail = (label: string, value: string | undefined) => value ? <div className="applicant-detail-item" key={label}><small>{label}</small><span>{value}</span></div> : null
  return <div className="applicant-application-details">
    <div className="applicant-detail-grid">
      {detail('Application reference', application.id)}{detail('Applicant name', application.name)}{detail('Email address', application.email)}{detail('Phone number', application.phone)}{detail('Programme', application.programme)}{detail('Academic session', application.academicSession)}{detail('Study mode', application.studyMode)}{detail('Previous school', application.previousSchool)}{detail('Entry qualification', application.qualification)}{detail('Application fee', application.feeStatus === 'Pending' ? `${application.currency} ${application.feeAmount.toLocaleString('en-NG')} due` : application.feeStatus === 'Paid' ? 'Paid' : 'No fee required')}
    </div>
    <div className="applicant-document-summary">
      <div><FileText size={17}/><span><b>Supporting document</b><small>{application.supportingDocument?.fileName ?? 'No document uploaded yet'}</small></span></div>
      {application.supportingDocument && <button type="button" className="button secondary small" disabled={previewBusy} onClick={() => void openPreview()}>{previewBusy ? 'Opening…' : 'Preview document'} <Eye size={14}/></button>}
    </div>
    {previewError && <div className="public-form-error" role="alert">{previewError}</div>}
    {application.status === 'Documents needed' && <form className="applicant-requested-document" onSubmit={(event) => void upload(event)} aria-busy={busy}>
      <div><b>Admissions needs an additional document</b><p>Upload the requested supporting document as a PDF, JPG, or PNG (maximum 10 MB). If you already uploaded one, this file will replace it.</p></div>
      <label htmlFor={`requested-document-${application.id}`}>Choose document<input id={`requested-document-${application.id}`} type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(''); setNotice('') }}/></label>
      {file && <small className="applicant-document-selected">Selected: {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)</small>}
      {error && <div className="public-form-error" role="alert">{error}</div>}{notice && <div className="applicant-verification-notice" role="status">{notice}</div>}
      <button className="button primary small" type="submit" disabled={busy || !file}>{busy ? 'Uploading document…' : 'Upload requested document'} <Upload size={14}/></button>
    </form>}
    {preview && <div className="applicant-preview-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null) }}><section className="applicant-preview-dialog" role="dialog" aria-modal="true" aria-label={`Preview ${preview.fileName}`}><header><div><b>{preview.fileName}</b><small>Private application document</small></div><div><a className="button secondary small" href={preview.url} download={preview.fileName}>Download <Download size={14}/></a><button className="button secondary small" type="button" aria-label="Close preview" onClick={() => setPreview(null)}><X size={15}/></button></div></header>{preview.contentType === 'application/pdf' ? <iframe title={`Preview of ${preview.fileName}`} src={preview.url}/> : preview.contentType.startsWith('image/') ? <img src={preview.url} alt={`Preview of ${preview.fileName}`}/> : <p>This file type cannot be previewed. Download the file to view it.</p>}</section></div>}
  </div>
}

export function ApplicantPortalPage() {
  const [applications, setApplications] = useState<AdmissionApplication[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [payingId, setPayingId] = useState('')
  const [expandedApplicationId, setExpandedApplicationId] = useState('')
  const [activatingStudent, setActivatingStudent] = useState(false)
  const [signedIn, setSignedIn] = useState(Boolean(getApplicantAuth()))
  const navigate = useNavigate()

  const refresh = useCallback(() => {
    setBusy(true)
    setError('')
    void loadApplicantApplications()
      .then(setApplications)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load applications.'))
      .finally(() => setBusy(false))
  }, [])

  useEffect(() => {
    if (!signedIn) return
    refresh()
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 20_000)
    return () => window.clearInterval(interval)
  }, [refresh, signedIn])

  useEffect(() => {
    const session = signedIn ? getApplicantAuth() : null
    if (!session?.sessionExpiresAt) return
    const timeout = window.setTimeout(() => { clearApplicantAuth(); setSignedIn(false); setApplications([]); navigate('/applicant/login', { replace: true }) }, Math.max(0, Date.parse(session.sessionExpiresAt) - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [signedIn, navigate])

  useEffect(() => {
    const syncSession = () => setSignedIn(Boolean(getApplicantAuth()))
    window.addEventListener('cesmas-applicant-auth-change', syncSession)
    return () => window.removeEventListener('cesmas-applicant-auth-change', syncSession)
  }, [])

  const logout = async () => {
    await signOutApplicant()
    setSignedIn(false)
    setApplications([])
    navigate('/applicant/login', { replace: true })
  }

  const payApplication = async (application: AdmissionApplication) => {
    setPayingId(application.id)
    setError('')
    try {
      const checkout = await startAdmissionPayment(application.id, application.email)
      window.location.assign(checkout.checkoutUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start application fee payment.')
    } finally {
      setPayingId('')
    }
  }

  const continueToStudentDashboard = async () => {
    setActivatingStudent(true)
    setError('')
    try {
      const result = await activateAcceptedStudentAccount()
      navigate(result.activated ? '/' : '/student/login', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open your student portal.')
    } finally {
      setActivatingStudent(false)
    }
  }

  const updateApplication = (updated: AdmissionApplication) => setApplications((current) => current.map((application) => application.id === updated.id ? updated : application))

  if (!signedIn) return <ApplicantLayout><section className="public-message-card"><h1>Sign in to view your applications</h1><p>Your application progress is private to your verified applicant account.</p><Link className="button primary" to="/applicant/login">Applicant sign in <ArrowRight size={15}/></Link></section></ApplicantLayout>

  const session = getApplicantAuth()
  return <ApplicantLayout><section className="applicant-portal-card" aria-busy={busy || activatingStudent || Boolean(payingId)}>
    <header className="applicant-portal-heading">
      <div><span className="public-eyebrow">APPLICANT PORTAL</span><h1>Your applications</h1><p>{session?.user.name} · {session?.user.email}</p></div>
      <div><button className="button secondary small" onClick={refresh} disabled={busy || activatingStudent}><RefreshCw size={14}/> Refresh</button><button className="button secondary small" onClick={() => void logout()} disabled={activatingStudent}><LogOut size={14}/> Sign out</button></div>
    </header>
    {error && <div className="public-form-error" role="alert">{error}<button className="text-link" onClick={refresh}>Retry</button></div>}
    {busy ? <p className="applicant-portal-empty" role="status">Loading your applications…</p> : applications.length ? <div className="applicant-application-list">
      {applications.map((application) => <article className="applicant-application-row" aria-busy={payingId === application.id || activatingStudent} key={application.id}>
        <div><b>{application.cycleTitle}</b><span>{application.programme} · {application.academicSession}</span><small>Reference {application.id} · Submitted {application.submitted}</small></div>
        <div>
          <strong className={'badge ' + (application.status === 'Accepted' || application.status === 'Offer issued' ? 'success' : application.status === 'Under review' || application.status === 'Payment required' ? 'pending' : 'neutral')}>{application.status}</strong>
          <small>{application.feeStatus === 'Pending' ? 'Fee due: ' + application.currency + ' ' + application.feeAmount.toLocaleString('en-NG') : application.feeStatus === 'Paid' ? 'Fee paid' : 'No application fee'}</small>
          {application.feeStatus === 'Pending' && <button className="button primary small" disabled={payingId !== '' || activatingStudent} onClick={() => void payApplication(application)}>{payingId === application.id ? 'Opening checkout…' : 'Pay fee'} <ArrowRight size={13}/></button>}
          {application.status === 'Accepted' && <button className="button primary small" disabled={activatingStudent || payingId !== ''} onClick={() => void continueToStudentDashboard()}>{activatingStudent ? 'Opening student portal…' : 'Continue to student dashboard'} <ArrowRight size={13}/></button>}
          <button className="button secondary small" type="button" aria-expanded={expandedApplicationId === application.id} onClick={() => setExpandedApplicationId((current) => current === application.id ? '' : application.id)}>{expandedApplicationId === application.id ? 'Hide application details' : application.status === 'Documents needed' ? 'Review request & upload' : 'View application details'} <ArrowRight size={13}/></button>
        </div>
        {expandedApplicationId === application.id && <ApplicantApplicationDetails application={application} onUpdated={updateApplication}/>}
      </article>)}
    </div> : <div className="applicant-portal-empty">No applications are linked to this account yet. Start from an admission link shared by your institution.</div>}
  </section></ApplicantLayout>
}
