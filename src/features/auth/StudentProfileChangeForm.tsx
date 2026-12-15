import { useEffect, useState, type FormEvent } from 'react'
import { Check, LoaderCircle, RefreshCw, Send, ShieldCheck, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadMyProfileChangeRequests, submitMyProfileChangeRequest, type StudentProfileChanges, type StudentProfileChangeRequest, type StudentRecord } from '@/features/students/students-api'
import '@/features/students/student-profile-changes.css'

const fields: { key: keyof StudentProfileChanges; label: string; type?: string; options?: string[] }[] = [
  { key: 'name', label: 'Full name' }, { key: 'email', label: 'Email address', type: 'email' }, { key: 'phone', label: 'Phone number', type: 'tel' },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date' }, { key: 'gender', label: 'Gender', options: ['Female', 'Male', 'Non-binary', 'Another identity', 'Prefer not to say'] }, { key: 'residence', label: 'Residential address' },
  { key: 'emergencyContactName', label: 'Emergency contact name' }, { key: 'emergencyContactRelationship', label: 'Emergency contact relationship', options: ['Parent or guardian', 'Spouse or partner', 'Sibling', 'Child', 'Other relative', 'Friend', 'Other'] }, { key: 'emergencyContactPhone', label: 'Emergency contact phone', type: 'tel' },
]

export function StudentProfileChangeForm() {
  const [current, setCurrent] = useState<StudentRecord | null>(null)
  const [draft, setDraft] = useState<StudentProfileChanges>({})
  const [requests, setRequests] = useState<StudentProfileChangeRequest[]>([])
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const refresh = async () => {
    setLoading(true)
    setError('')
    try { const result = await loadMyProfileChangeRequests(); setCurrent(result.currentProfile); setDraft(result.currentProfile); setRequests(result.requests) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load your profile.') }
    finally { setLoading(false) }
  }
  useEffect(() => {
    let active = true
    loadMyProfileChangeRequests().then((result) => {
      if (active) { setCurrent(result.currentProfile); setDraft(result.currentProfile); setRequests(result.requests) }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load your profile.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const changes: StudentProfileChanges = {}
    for (const field of fields) {
      const value = draft[field.key]?.toString().trim() ?? ''
      const oldValue = current?.[field.key]?.toString().trim() ?? ''
      if (value !== oldValue) Object.assign(changes, { [field.key]: value || null })
    }
    if (!Object.keys(changes).length) { setError('Make at least one change before submitting.'); return }
    if (changes.name === null || changes.email === null) { setError('Name and email address cannot be left blank.'); return }
    setSaving(true)
    try { await submitMyProfileChangeRequest(changes, reason); setReason(''); setNotice('Your profile change request was sent to an administrator.'); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit your request.') }
    finally { setSaving(false) }
  }
  const pending = requests.some((request) => request.status === 'PENDING')
  const labels = Object.fromEntries(fields.map((field) => [field.key, field.label])) as Record<keyof StudentProfileChanges, string>
  return <div className="page profile-settings-page student-profile-change-page" aria-busy={loading}>
    <div className="profile-settings-topline"><Link className="profile-settings-back" to="/"><UserRound size={15}/> Dashboard</Link><span>STUDENT · PROFILE</span></div>
    <header className="profile-page-heading"><div><span className="profile-settings-eyebrow">STUDENT ACCOUNT</span><h1>Profile details</h1><p>Submit personal detail updates for administrator review. Changes take effect after approval.</p></div></header>
    {error && <div className="profile-page-alert error" role="alert"><ShieldCheck size={17}/><span>{error}</span>{!loading && <button type="button" onClick={() => void refresh()}><RefreshCw size={15}/> Retry</button>}</div>}
    {notice && <div className="profile-page-alert success" role="status"><Check size={17}/>{notice}</div>}
    {loading ? <section className="profile-page-loading card"><LoaderCircle size={20}/> Loading your student profile…</section> : <>
      <form className="card student-profile-edit-card" onSubmit={(event) => void submit(event)}>
        <div className="profile-section-heading"><span className="profile-section-icon"><UserRound size={17}/></span><div><h2>Request profile updates</h2><p>Student ID {current?.id} · {current?.programme}{current?.level ? ` · ${current.level}` : ''}</p></div></div>
        {pending && <p className="student-profile-pending-note">You have a request awaiting review. Submit another after it has been decided.</p>}
        <div className="student-profile-fields">{fields.map((field) => { const value = draft[field.key]?.toString() ?? ''; return <label className="profile-page-field" key={field.key}>{field.label}{field.options ? <select value={value} onChange={(event) => setDraft((draftValue) => ({ ...draftValue, [field.key]: event.target.value }))} disabled={pending}><option value="">Select {field.label.toLowerCase()}</option>{value && !field.options.includes(value) && <option value={value}>{value}</option>}{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select> : <input type={field.type ?? 'text'} maxLength={field.key === 'email' ? 254 : 180} value={value} onChange={(event) => setDraft((draftValue) => ({ ...draftValue, [field.key]: event.target.value }))} disabled={pending} autoComplete={field.key === 'name' ? 'name' : field.key === 'email' ? 'email' : field.key === 'phone' ? 'tel' : undefined}/>}</label> })}</div>
        <label className="profile-page-field">Why are these changes needed?<textarea required minLength={5} maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} disabled={pending} placeholder="Briefly explain your request"/></label>
        <div className="student-profile-form-actions"><small>Academic programme, level, student ID, grades and account status can only be changed by institution staff. An approved email change also updates your sign-in email.</small><button className="button primary" type="submit" disabled={saving || pending}><Send size={14}/>{saving ? 'Submitting…' : 'Submit for review'}</button></div>
      </form>
      <section className="card student-profile-history"><div className="profile-section-heading"><div><h2>Request history</h2><p>Track the status and administrator decision for each request.</p></div></div>
        {requests.length ? <div className="student-profile-request-list">{requests.map((request) => <article key={request.id} className="student-profile-request"><header><div><b>Profile update request</b><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(request.submittedAt))}</small></div><span className={`badge ${request.status === 'APPROVED' ? 'success' : request.status === 'REJECTED' ? 'neutral' : 'pending'}`}>{request.status.toLowerCase()}</span></header><div className="student-profile-diff-list">{Object.entries(request.changes).map(([key, value]) => <div key={key}><span>{labels[key as keyof StudentProfileChanges]}</span><small>{request.currentProfile[key as keyof StudentProfileChanges] || 'Not provided'} → {value || 'Not provided'}</small></div>)}</div><p>{request.reason}</p>{request.decisionNote && <small className="student-profile-decision-note">Administrator note: {request.decisionNote}</small>}</article>)}</div> : <div className="empty">No profile change requests yet.</div>}
      </section>
    </>}
  </div>
}
