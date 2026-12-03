import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, Check, ClipboardList, GraduationCap, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { getApplicantSession, getApplicationCycle } from '@/features/admissions/applicant-auth'
import { students } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { defermentStorageKey, getDefermentRequests, saveDefermentRequests, type DefermentRequest, type DefermentType } from './deferment-store'
import './deferments.css'

const sessions = ['2026/2027', '2027/2028', '2028/2029', '2029/2030', '2030/2031', '2031/2032', '2032/2033']
const types: { value: DefermentType; label: string }[] = [
  { value: 'Admission', label: 'Defer my admission' },
  { value: 'Semester', label: 'Defer a semester' },
  { value: 'Course', label: 'Defer a course' },
  { value: 'Examination', label: 'Defer an examination' },
]
const statusTone = (status: DefermentRequest['status']) => status === 'Approved' ? 'success' : status === 'Pending approval' ? 'pending' : 'neutral'

export default function DefermentsPage({ role, actorName }: { role: Role; actorName: string }) {
  const isAdmin = role === 'Institution Administrator'
  const applicant = getApplicantSession()
  const previewStudent = students.find((student) => student.name.trim().toLowerCase() === actorName.trim().toLowerCase())
  const studentId = applicant?.applicationId ?? previewStudent?.id ?? ''
  const studentName = applicant?.name ?? previewStudent?.name ?? actorName
  const studentProgramme = applicant?.programme ?? previewStudent?.programme ?? 'Programme not assigned'
  const currentAdmissionSession = applicant ? getApplicationCycle(applicant.cycleSlug)?.academicSession ?? sessions[0]! : sessions[0]!
  const [requests, setRequests] = useState(getDefermentRequests)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [type, setType] = useState<DefermentType>('Admission')
  const [requestedSession, setRequestedSession] = useState(() => sessions.find((session) => session > currentAdmissionSession) ?? sessions[1]!)
  const [course, setCourse] = useState('')
  const [reason, setReason] = useState('')
  const [filter, setFilter] = useState('All requests')
  const [query, setQuery] = useState('')
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))

  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (event.key === defermentStorageKey || event.key === null) setRequests(getDefermentRequests()) }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  const visible = useMemo(() => requests
    .filter((request) => isAdmin || request.studentId === studentId)
    .filter((request) => filter === 'All requests' || request.status === filter)
    .filter((request) => `${request.studentName} ${request.studentId} ${request.programme} ${request.type} ${request.reason}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)), [requests, isAdmin, studentId, filter, query])
  const pendingCount = requests.filter((request) => request.status === 'Pending approval').length
  const approvedCount = requests.filter((request) => request.status === 'Approved').length

  const submitRequest = (event: React.FormEvent) => {
    event.preventDefault()
    if (role !== 'Student' || !studentId) { toast.error('Sign in with your student account to submit a deferment request.'); return }
    if (reason.trim().length < 10) { toast.error('Please explain your reason in at least 10 characters.'); return }
    if (type === 'Admission' && (!applicant || applicant.status !== 'Accepted')) { toast.error('Admission deferment is available after your offer has been accepted.'); return }
    if ((type === 'Course' || type === 'Examination') && course.trim().length < 2) { toast.error('Enter the course or examination you want to defer.'); return }
    const request: DefermentRequest = { id: `DEF-${Date.now()}`, studentId, studentName, programme: studentProgramme, type, requestedSession, ...(course.trim() ? { course: course.trim() } : {}), reason: reason.trim(), submittedAt: new Date().toISOString(), status: 'Pending approval' }
    const next = [request, ...getDefermentRequests()]
    saveDefermentRequests(next); setRequests(next); setDialogOpen(false); setReason(''); setCourse(''); setType('Admission'); setRequestedSession(sessions.find((session) => session > currentAdmissionSession) ?? sessions[1]!)
    toast.success('Deferment request submitted', { description: 'Your request is pending administrator approval.' })
  }

  const review = (request: DefermentRequest, status: 'Approved' | 'Declined') => {
    if (!isAdmin || request.status !== 'Pending approval') return
    const next = getDefermentRequests().map((item) => item.id === request.id ? { ...item, status, reviewedAt: new Date().toISOString(), reviewedBy: actorName } : item)
    saveDefermentRequests(next); setRequests(next)
    toast.success(status === 'Approved' ? 'Deferment request approved' : 'Deferment request declined', { description: `${request.studentName} can see the decision in their deferment workspace.` })
  }

  return <div className="page deferments-page"><PageHeading eyebrow="STUDENT SERVICES" title="Deferment requests" description={isAdmin ? 'Review student requests to defer admission, semesters, courses or examinations.' : 'Request an admission or study deferment and track the administrator’s decision.'} actions={!isAdmin ? <button className="button primary" onClick={() => setDialogOpen(true)}><Plus size={15}/> New deferment request</button> : undefined}/>
    <section className="deferment-metrics"><div className="card"><span>{isAdmin ? 'Pending approval' : 'My pending requests'}</span><b>{isAdmin ? pendingCount : requests.filter((item) => item.studentId === studentId && item.status === 'Pending approval').length}</b><small>Waiting for an administrator decision</small></div><div className="card"><span>{isAdmin ? 'Approved requests' : 'My approved requests'}</span><b>{isAdmin ? approvedCount : requests.filter((item) => item.studentId === studentId && item.status === 'Approved').length}</b><small>Approved deferment requests</small></div><div className="card"><span>{isAdmin ? 'Total requests' : 'Admission status'}</span><b>{isAdmin ? requests.length : applicant?.status === 'Accepted' ? 'Accepted' : 'Student record'}</b><small>{isAdmin ? 'All students and programmes' : studentProgramme}</small></div></section>
    <section className="card deferment-directory"><div className="deferment-directory-heading"><div><h2>{isAdmin ? 'Student requests' : 'My deferment requests'}</h2><p>{isAdmin ? 'Only administrators can approve or decline submitted deferment requests.' : 'Your admission remains active until an administrator approves a deferral.'}</p></div><span className="badge neutral">{visible.length} requests</span></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={15}/><input aria-label="Search deferment requests" placeholder="Search student, programme or request" value={query} onChange={(event) => setQuery(event.target.value)}/></label><select className="select-small" aria-label="Filter deferment requests by status" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All requests</option><option>Pending approval</option><option>Approved</option><option>Declined</option></select></div><div className="table-scroll"><table><thead><tr>{isAdmin && <th>STUDENT</th>}<th>REQUEST</th><th>PROGRAMME</th><th>REQUESTED SESSION</th><th>REASON / COURSE</th><th>SUBMITTED</th><th>STATUS</th>{isAdmin && <th>ADMIN ACTION</th>}</tr></thead><tbody>{visible.map((request) => <tr key={request.id}>{isAdmin && <td><b>{request.studentName}</b><small>{request.studentId}</small></td>}<td><b>{request.type} deferment</b><small>{request.id}</small></td><td>{request.programme}</td><td>{request.requestedSession}</td><td>{request.course && <b>{request.course} · </b>}{request.reason}</td><td>{new Date(request.submittedAt).toLocaleDateString()}</td><td><span className={`badge ${statusTone(request.status)}`}>{request.status}</span>{request.reviewedAt && <small>Reviewed {new Date(request.reviewedAt).toLocaleDateString()} by {request.reviewedBy}</small>}</td>{isAdmin && <td>{request.status === 'Pending approval' ? <div className="deferment-review-actions"><button className="button primary small" onClick={() => review(request, 'Approved')}><Check size={13}/> Approve</button><button className="button danger small" onClick={() => review(request, 'Declined')}><X size={13}/> Decline</button></div> : <span className="muted">Decision recorded</span>}</td>}</tr>)}</tbody></table>{visible.length === 0 && <div className="deferment-empty"><CalendarClock size={24}/><b>{isAdmin ? 'No deferment requests found' : 'No deferment requests yet'}</b><p>{isAdmin ? 'Submitted student requests will appear here for review.' : 'Submit a request when you need to defer your admission, semester, course or examination.'}</p></div>}</div></section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => setDialogOpen(false)}><form ref={dialogRef as React.RefObject<HTMLFormElement>} className="modal deferment-request-modal" role="dialog" aria-modal="true" aria-labelledby="deferment-form-title" onSubmit={submitRequest} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="deferment-form-title">New deferment request</h2><p>All requests are reviewed by an administrator before a change takes effect.</p></div><button type="button" className="icon-button" aria-label="Close deferment request" onClick={() => setDialogOpen(false)}><X size={18}/></button></div><div className="deferment-request-identity"><span className="deferment-identity-icon"><GraduationCap size={17}/></span><span><b>{studentName}</b><small>{studentId} · {studentProgramme}</small></span></div><label className="form-label">What do you need to defer?<select value={type} onChange={(event) => { const nextType = event.target.value as DefermentType; setType(nextType); if (nextType === 'Admission' && requestedSession <= currentAdmissionSession) setRequestedSession(sessions.find((session) => session > currentAdmissionSession) ?? '') }}>{types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="form-label">Requested academic session<select required value={requestedSession} onChange={(event) => setRequestedSession(event.target.value)}>{sessions.filter((session) => type !== 'Admission' || session > currentAdmissionSession).map((session) => <option key={session}>{session}</option>)}</select></label>{(type === 'Course' || type === 'Examination') && <label className="form-label">Course or examination<input required value={course} onChange={(event) => setCourse(event.target.value)} placeholder="e.g. CSC 301 · Data Structures"/></label>}<label className="form-label">Reason<textarea required minLength={10} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why you are requesting this deferment"/></label><div className="deferment-request-note"><ClipboardList size={15}/><span>Submitting this request does not defer your admission or studies. The change takes effect only after administrator approval.</span></div><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="button primary">Submit for approval</button></div></form></div>}
  </div>
}
