import { useEffect, useState } from 'react'
import { Check, LoaderCircle, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { toast } from 'sonner'
import { loadProfileChangeRequests, reviewProfileChangeRequest, type StudentProfileChangeRequest, type StudentProfileChanges } from './students-api'
import './student-profile-changes.css'

const fieldLabels: Record<keyof StudentProfileChanges, string> = { name: 'Name', email: 'Email', phone: 'Phone', dateOfBirth: 'Date of birth', gender: 'Gender', residence: 'Residence', emergencyContactName: 'Emergency contact', emergencyContactRelationship: 'Relationship', emergencyContactPhone: 'Emergency phone' }

export function StudentProfileChangeReview() {
  const [requests, setRequests] = useState<StudentProfileChangeRequest[]>([])
  const [status, setStatus] = useState('Pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [working, setWorking] = useState('')
  const refresh = async () => {
    setLoading(true)
    setError('')
    try { setRequests((await loadProfileChangeRequests(status)).requests) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load profile change requests.') }
    finally { setLoading(false) }
  }
  useEffect(() => {
    let active = true
    loadProfileChangeRequests(status).then((result) => { if (active) setRequests(result.requests) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load profile change requests.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [status])
  const decide = async (request: StudentProfileChangeRequest, decision: 'Approved' | 'Rejected') => {
    const note = notes[request.id] ?? ''
    if (decision === 'Rejected' && note.trim().length < 3) { toast.error('Add a short reason before rejecting this request.'); return }
    setWorking(request.id)
    try { await reviewProfileChangeRequest(request.id, decision, note); toast.success(`Profile change request ${decision.toLowerCase()}.`); await refresh() }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not review the request.') }
    finally { setWorking('') }
  }
  return <section className="card student-profile-review"><header className="student-profile-review-heading"><div><span className="student-profile-review-icon"><ShieldCheck size={16}/></span><div><h2>Student profile change requests</h2><p>Review personal detail updates before they are applied to student records.</p></div></div><label>Request status<select value={status} onChange={(event) => { setLoading(true); setStatus(event.target.value) }}><option>Pending</option><option>Approved</option><option>Rejected</option><option>All</option></select></label></header>
    {error && <div className="student-profile-review-error" role="alert">{error}<button type="button" onClick={() => void refresh()} aria-label="Retry"><RefreshCw size={14}/></button></div>}
    {loading ? <div className="student-profile-review-loading"><LoaderCircle size={17}/> Loading profile requests…</div> : requests.length ? <div className="student-profile-review-list">{requests.map((request) => <article className="student-profile-review-item" key={request.id}><header><div><b>{request.studentName}</b><span>{request.studentId} · {request.programme}{request.level ? ` · ${request.level}` : ' · Professional programme'}</span><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(request.submittedAt))}</small></div><span className={`badge ${request.status === 'APPROVED' ? 'success' : request.status === 'REJECTED' ? 'neutral' : 'pending'}`}>{request.status.toLowerCase()}</span></header><div className="student-profile-review-diff">{Object.entries(request.changes).map(([key, value]) => <div key={key}><span>{fieldLabels[key as keyof StudentProfileChanges] ?? key}</span><small>{request.currentProfile[key as keyof StudentProfileChanges] || 'Not provided'} → {value || 'Not provided'}</small></div>)}</div><p className="student-profile-review-reason"><b>Student explanation</b>{request.reason}</p>{request.status === 'PENDING' ? <><label className="student-profile-review-note">Decision note (required to reject)<textarea rows={2} maxLength={1000} value={notes[request.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Optional note for approval, required for rejection"/></label><div className="student-profile-review-actions"><button className="button secondary" disabled={working === request.id} onClick={() => void decide(request, 'Rejected')}><X size={14}/> Reject</button><button className="button primary" disabled={working === request.id} onClick={() => void decide(request, 'Approved')}>{working === request.id ? <LoaderCircle size={14}/> : <Check size={14}/>} Approve and update profile</button></div></> : request.decisionNote && <p className="student-profile-review-decision"><b>Administrator note</b>{request.decisionNote}</p>}</article>)}</div> : <div className="empty">No profile change requests in this status.</div>}
  </section>
}
