import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, GraduationCap, MailCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchApi, saveApiAuth, type AuthResponse } from './api-auth'
import { normalizeEmailAddress } from '@/shared/normalizeEmailAddress'
import { PasswordMatchFeedback } from '@/shared/PasswordMatchFeedback'
import { TimezoneSelect } from '@/shared/TimezoneSelect'
import './institution-onboarding.css'
import '../admissions/applicant-access.css'


type Fields = {
  institutionName: string
  slug: string
  institutionType: string
  legalName: string
  registrationNumber: string
  contactEmail: string
  phone: string
  website: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  countryCode: string
  timezone: string
  currency: string
  academicYearStartMonth: number
  ownerName: string
  ownerEmail: string
  ownerPassword: string
}

type ApiError = { message?: string | string[] }

const initial: Fields = {
  institutionName: '',
  slug: '',
  institutionType: 'UNIVERSITY',
  legalName: '',
  registrationNumber: '',
  contactEmail: '',
  phone: '',
  website: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'Nigeria',
  countryCode: 'NG',
  timezone: 'Africa/Lagos',
  currency: 'NGN',
  academicYearStartMonth: 9,
  ownerName: '',
  ownerEmail: '',
  ownerPassword: '',
}

const nigerianStates = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo',
  'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa',
  'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba',
  'Yobe', 'Zamfara',
]

function responseMessage(result: ApiError): string {
  return Array.isArray(result.message) ? result.message.join(', ') : result.message ?? 'The request could not be completed.'
}

export function InstitutionOnboardingPage() {
  const [form, setForm] = useState(initial)
  const [slugEdited, setSlugEdited] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [otherState, setOtherState] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [verificationRequired, setVerificationRequired] = useState(false)
  const [ownerCode, setOwnerCode] = useState('')
  const navigate = useNavigate()

  const update = (key: keyof Fields, value: string | number) => {
    if (key === 'slug') setSlugEdited(true)
    setForm((current) => ({
      ...current,
      [key]: key === 'slug' && typeof value === 'string'
        ? value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
        : value,
      ...(key === 'institutionName' && !slugEdited
        ? { slug: String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) }
        : {}),
    }))
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (form.ownerPassword !== confirmPassword) {
      setError('The administrator passwords do not match.')
      return
    }

    setBusy(true)
    try {
      const contactEmail = normalizeEmailAddress(form.contactEmail)
      const ownerEmail = normalizeEmailAddress(form.ownerEmail)
      setForm((current) => ({ ...current, contactEmail, ownerEmail }))
      const payload = { ...form, contactEmail, ownerEmail, state: form.state === 'OTHER' ? otherState.trim() : form.state }
      const response = await fetchApi('/auth/institutions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json() as ApiError & { verificationRequired?: boolean }
      if (!response.ok) throw new Error(responseMessage(result))
      if (!result.verificationRequired) throw new Error('The server did not start email verification. Please try again.')
      setVerificationRequired(true)
      setNotice('A verification code has been sent to the first administrator email.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start institution verification.')
    } finally {
      setBusy(false)
    }
  }

  const verifyEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!/^\d{6}$/.test(ownerCode)) {
      setError('Enter the six-digit code sent to the administrator email.')
      return
    }

    setBusy(true)
    try {
      const response = await fetchApi('/auth/institutions/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactEmail: form.contactEmail,
          ownerEmail: form.ownerEmail,
          ownerCode,
        }),
      })
      const result = await response.json() as ApiError & Partial<AuthResponse>
      if (!response.ok) throw new Error(responseMessage(result))
      if (!result.accessToken || !result.refreshToken || !result.user) {
        throw new Error('Email verification succeeded but the server did not return an administrator session.')
      }
      saveApiAuth({ accessToken: result.accessToken, refreshToken: result.refreshToken, user: result.user })
      navigate('/', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify the administrator email.')
    } finally {
      setBusy(false)
    }
  }

  const resendCode = async () => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const response = await fetchApi('/auth/institutions/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactEmail: form.contactEmail, ownerEmail: form.ownerEmail }),
      })
      const result = await response.json() as ApiError & { sent?: boolean }
      if (!response.ok) throw new Error(responseMessage(result))
      if (!result.sent) throw new Error('The server did not resend a verification code. Please try again.')
      setOwnerCode('')
      setNotice('A new code has been sent. The previous code is no longer valid.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resend the verification code.')
    } finally {
      setBusy(false)
    }
  }

  const field = (key: keyof Fields, label: string, type = 'text', required = true, minLength?: number, description?: string) => (
    <label className="form-label onboarding-field">
      <span>{label}{required && <span className="required-mark" aria-hidden="true"> *</span>}</span>
      <input
        required={required}
        minLength={minLength}
        type={type}
        value={form[key]}
        onChange={(event) => update(key, event.target.value)}
      />
      {description && <small>{description}</small>}
    </label>
  )

  const passwordField = (
    id: string,
    label: string,
    value: string,
    visible: boolean,
    onChange: (value: string) => void,
    onToggle: () => void,
    feedback?: ReactNode,
  ) => (
    <label className="form-label onboarding-field">
      <span>{label}<span className="required-mark" aria-hidden="true"> *</span></span>
      <span className="onboarding-password-input">
        <input
          id={id}
          autoComplete="new-password"
          type={visible ? 'text' : 'password'}
          minLength={8}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="password-visibility-toggle"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          aria-controls={id}
          onClick={onToggle}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
      {feedback}
    </label>
  )

  return (
    <main className="public-access institution-onboarding">
      <header className="public-access-header">
        <Link className="public-access-brand" to="/">
          <span><GraduationCap size={19} /></span>
          <b>cephas <small>HIGHERED</small></b>
        </Link>
        <span>INSTITUTION ONBOARDING</span>
      </header>
      <div className="public-access-content onboarding-content">
        <section className="institution-onboarding-card">
          <div className="onboarding-heading">
            <span className="onboarding-icon">{verificationRequired ? <MailCheck size={20} /> : <Building2 size={20} />}</span>
            <span className="public-eyebrow">{verificationRequired ? 'EMAIL VERIFICATION' : 'CREATE YOUR WORKSPACE'}</span>
            <h1>{verificationRequired ? 'Verify administrator email' : 'Register your institution'}</h1>
            <p>{verificationRequired
              ? <>Enter the six-digit code sent to <strong>{form.ownerEmail}</strong>.</>
              : 'Set up your institution and create the first administrator account.'}</p>
          </div>

          <div className="onboarding-steps" aria-label="Onboarding progress">
            <div className={verificationRequired ? 'onboarding-step complete' : 'onboarding-step active'}>
              <span>{verificationRequired ? '✓' : '1'}</span><b>Institution details</b>
            </div>
            <i />
            <div className={`onboarding-step ${verificationRequired ? 'active' : ''}`}>
              <span>2</span><b>Verify administrator</b>
            </div>
          </div>

          <p className="onboarding-required-note"><span className="required-mark">*</span> Required fields</p>

          {verificationRequired ? (
            <form className="onboarding-form" onSubmit={verifyEmail}>
              {notice && <div className="public-success-message" role="status">{notice}</div>}
              <label className="form-label onboarding-field">
                <span>Verification code<span className="required-mark" aria-hidden="true"> *</span></span>
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={ownerCode}
                  onChange={(event) => setOwnerCode(event.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code"
                />
              </label>
              {error && <p className="public-form-error" role="alert">{error}</p>}
              <div className="onboarding-actions">
                <button className="button secondary" type="button" onClick={resendCode} disabled={busy}>Resend code</button>
                <button className="button primary" disabled={busy}>
                  {busy ? 'Verifying…' : 'Verify and create workspace'} <ArrowRight size={15} />
                </button>
              </div>
            </form>
          ) : (
            <form className="onboarding-form" onSubmit={submit}>
              <section className="onboarding-section">
                <div className="onboarding-section-heading"><span>01</span><div><h2>Institution details</h2><p>Workspace and official contact information</p></div></div>
                <div className="onboarding-fields">
                  {field('institutionName', 'Institution name')}
                  <label className="form-label onboarding-field">
                    <span>Workspace URL slug<span className="required-mark" aria-hidden="true"> *</span></span>
                    <input required minLength={3} maxLength={60} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" autoCapitalize="none" spellCheck={false} value={form.slug} onChange={(event) => update('slug', event.target.value)} />
                    <small>A short, unique identifier for your institution's CESMAS workspace address. It is filled from the institution name and can be edited. Use lowercase letters, numbers and hyphens, for example: hisgrace-university.</small>
                  </label>
                  <label className="form-label onboarding-field">
                    <span>Institution type<span className="required-mark" aria-hidden="true"> *</span></span>
                    <select required value={form.institutionType} onChange={(event) => update('institutionType', event.target.value)}>
                      {['UNIVERSITY', 'COLLEGE', 'POLYTECHNIC', 'INSTITUTE', 'OTHER'].map((type) => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  {field('legalName', 'Legal name', 'text', false)}
                  {field('registrationNumber', 'Registration number', 'text', false)}
                  {field('contactEmail', 'Institution contact email', 'email')}
                  {field('phone', 'Institution phone', 'tel')}
                  {field('website', 'Website', 'url', false)}
                  {field('addressLine1', 'Address line 1')}
                  {field('addressLine2', 'Address line 2', 'text', false)}
                  {field('country', 'Country')}
                  {field('countryCode', 'Country code (ISO 2)')}
                  <label className="form-label onboarding-field">
                    <span>State / Province<span className="required-mark" aria-hidden="true"> *</span></span>
                    <select required value={form.state} onChange={(event) => update('state', event.target.value)}>
                      <option value="">Choose a state or province</option>
                      {nigerianStates.map((state) => <option key={state} value={state}>{state}</option>)}
                      <option value="OTHER">Other / not listed</option>
                    </select>
                  </label>
                  {form.state === 'OTHER' && (
                    <label className="form-label onboarding-field">
                      <span>Enter state / province<span className="required-mark" aria-hidden="true"> *</span></span>
                      <input required value={otherState} onChange={(event) => setOtherState(event.target.value)} />
                    </label>
                  )}
                  {field('city', 'City')}
                  {field('postalCode', 'Postal code', 'text', false)}
                  <label className="form-label onboarding-field">
                    <span>Institution timezone<span className="required-mark" aria-hidden="true"> *</span></span>
                    <TimezoneSelect value={form.timezone} onChange={(value) => update('timezone', value)}/>
                    <small>Used for deadlines, schedules and local dates. Times include the current UTC offset.</small>
                  </label>
                  {field('currency', 'Currency (ISO 4217)')}
                  <label className="form-label onboarding-field">
                    <span>Academic year starts in<span className="required-mark" aria-hidden="true"> *</span></span>
                    <select required value={form.academicYearStartMonth} onChange={(event) => update('academicYearStartMonth', Number(event.target.value))}>
                      {Array.from({ length: 12 }, (_, index) => (
                        <option key={index + 1} value={index + 1}>{new Date(2026, index, 1).toLocaleString('en', { month: 'long' })}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>

              <section className="onboarding-section">
                <div className="onboarding-section-heading"><span>02</span><div><h2>First administrator</h2><p>This email will be verified before the workspace is activated</p></div></div>
                <div className="onboarding-fields">
                  {field('ownerName', 'Administrator full name')}
                  {field('ownerEmail', 'Administrator email', 'email')}
                  {passwordField('owner-password', 'Password (at least 8 characters)', form.ownerPassword, showPassword, (value) => update('ownerPassword', value), () => setShowPassword((shown) => !shown))}
                  {passwordField('confirm-owner-password', 'Confirm password', confirmPassword, showConfirmPassword, setConfirmPassword, () => setShowConfirmPassword((shown) => !shown), <PasswordMatchFeedback password={form.ownerPassword} confirmation={confirmPassword}/>)}
                </div>
              </section>

              {notice && <div className="public-success-message" role="status">{notice}</div>}
              {error && <p className="public-form-error" role="alert">{error}</p>}
              <div className="onboarding-actions">
                <Link className="public-back-link" to="/institution/login"><ArrowLeft size={14} /> Back to institution sign in</Link>
                <button className="button primary" disabled={busy}>
                  {busy ? 'Sending code…' : 'Continue to verification'} <ArrowRight size={15} />
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
      <footer className="public-access-footer">Institution setup · CESMAS</footer>
    </main>
  )
}
