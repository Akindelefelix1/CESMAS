import { useEffect, useState } from 'react'
import { CalendarClock, Check, ChevronLeft, ChevronRight, ClipboardList, GraduationCap, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { createDeferment, loadDeferments, reviewDeferment, type DefermentsResponse } from './deferments-api'
import type { DefermentRequest, DefermentType } from './deferment-store'
import './deferments.css'
import './deferment-api.css'

const types: { value: DefermentType; label: string }[] = [
  { value: 'Admission', label: 'Defer my admission' },
  { value: 'Semester', label: 'Defer a semester' },
  { value: 'Course', label: 'Defer a course' },
  { value: 'Examination', label: 'Defer an examination' },
]
const pageSize = 20
const statusTone = (status: DefermentRequest['status']) => status === 'Approved' ? 'success' : status === 'Pending approval' ? 'pending' : 'neutral'
const displayDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))

export default function DefermentsPage({ role, userId }: { role: Role; userId: string }) {
  const isStudent = role === 'Student'
  const [data, setData] = useState<DefermentsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [declineRequest, setDeclineRequest] = useState<DefermentRequest | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [reviewingId, setReviewingId] = useState('')
  const [type, setType] = useState<DefermentType>('Semester')
  const [requestedSession, setRequestedSession] = useState('')
  const [course, setCourse] = useState('')
  const [reason, setReason] = useState('')
  const [filter, setFilter] = useState('All requests')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const declineDialogRef = useDialogAccessibility(Boolean(declineRequest), () => setDeclineRequest(null))

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    const timer = window.setTimeout(() => {
      void loadDeferments({ page, pageSize, search: query, status: filter }).then((result) => {
        if (active) {
          setData(result)
          if (page > Math.max(1, result.totalPages)) setPage(Math.max(1, result.totalPages))
          setRequestedSession((current) => result.sessions.includes(current) ? current : (result.sessions.find((session) => session > (result.student?.entrySession ?? result.currentSession)) ?? result.currentSession))
        }
      }).catch((error: unknown) => {
        if (active) {
          setData(null)
          setLoadError(error instanceof Error ? error.message : 'Could not load deferment requests.')
        }
      }).finally(() => { if (active) setLoading(false) })
    }, query ? 250 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [page, query, filter, refreshKey, role, userId])

  const reload = () => setRefreshKey((current) => current + 1)
  const canReview = data?.permissions.canReview ?? false
  const canCreate = data?.permissions.canCreate ?? false
  const visibleTypes = types.filter((item) => item.value !== 'Admission' || data?.student?.canRequestAdmission)
  const deferableItems = type === 'Course'
    ? (data?.deferableCourses ?? []).filter((item) => item.academicSession === requestedSession)
    : type === 'Examination'
      ? (data?.deferableExaminations ?? []).filter((item) => item.academicSession === requestedSession)
      : []

  const openRequest = () => {
    if (!canCreate || !data?.student) { toast.error('A student account linked to an active student record is required to submit a request.'); return }
    setType(visibleTypes[0]?.value ?? 'Semester')
    setCourse('')
    setReason('')
    setDialogOpen(true)
  }

  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (reason.trim().length < 10) { toast.error('Please explain your reason in at least 10 characters.'); return }
    if ((type === 'Course' || type === 'Examination') && course.trim().length < 2) { toast.error('Enter the course or examination you want to defer.'); return }
    if (!requestedSession) { toast.error('Choose an academic session.'); return }
    setSaving(true)
    try {
      await createDeferment({ type, requestedSession, ...(course.trim() ? { course: course.trim() } : {}), reason: reason.trim() })
      setDialogOpen(false)
      setPage(1)
      setReason('')
      setCourse('')
      toast.success('Deferment request submitted', { description: 'Your request is pending administrator review.' })
      reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not submit deferment request.')
    } finally { setSaving(false) }
  }

  const review = async (request: DefermentRequest, status: 'Approved' | 'Declined', adminNote?: string) => {
    if (!canReview || loading || request.status !== 'Pending approval') return
    setReviewingId(request.id)
    try {
      await reviewDeferment(request.id, status, adminNote)
      if (status === 'Declined') setDeclineRequest(null)
      toast.success(status === 'Approved' ? 'Deferment request approved' : 'Deferment request declined', { description: `${request.studentName} can now see the decision.` })
      reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not review deferment request.')
    } finally { setReviewingId('') }
  }

  const confirmDecline = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!declineRequest || reviewNote.trim().length < 5) { toast.error('Add a short explanation for the student.'); return }
    await review(declineRequest, 'Declined', reviewNote.trim())
  }

  const summary = data?.summary ?? { total: 0, pending: 0, approved: 0 }
  const pageCount = Math.max(1, data?.totalPages ?? 1)

  return <div className="page deferments-page" aria-busy={loading}>
    <PageHeading eyebrow="STUDENT SERVICES" title="Deferment requests" description={canReview ? 'Review student requests to defer admission, semesters, courses or examinations.' : isStudent ? 'Submit an admission or study deferment request and track the decision.' : 'Student request details are visible to authorised deferment reviewers.'} actions={canCreate ? <button className="button primary" disabled={loading} onClick={openRequest}><Plus size={15}/> New deferment request</button> : undefined}/>
    {loadError && <div className="deferment-load-error" role="alert"><span>{loadError}</span><button className="button secondary small" onClick={reload}>Try again</button></div>}
    <section className="deferment-metrics" aria-busy={loading}>
      <div className="card"><span>{canReview ? 'Pending approval' : 'My pending requests'}</span><b>{summary.pending}</b><small>Waiting for an administrator decision</small></div>
      <div className="card"><span>{canReview ? 'Approved requests' : 'My approved requests'}</span><b>{summary.approved}</b><small>Approved deferment requests</small></div>
      <div className="card"><span>{canReview ? 'Total requests' : 'Student record'}</span><b>{canReview ? summary.total : data?.student?.status === 'PENDING' ? 'Pending clearance' : data?.student?.status ?? (loading ? '…' : 'Unavailable')}</b><small>{canReview ? 'Across this institution' : data?.student ? `${data.student.id} · ${data.student.programme}` : 'Linked to your signed-in account'}</small></div>
    </section>
    <section className="card deferment-directory" aria-busy={loading}>
      <div className="deferment-directory-heading"><div><h2>{canReview ? 'Student requests' : 'My deferment requests'}</h2><p>{canReview ? 'Only authorised reviewers can approve or decline submitted requests.' : 'A request does not change your status until an administrator approves it.'}</p></div><span className="badge neutral">{data?.total ?? 0} requests</span></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={15}/><input aria-label="Search deferment requests" placeholder="Search student, programme or request" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter deferment requests by status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}><option>All requests</option><option>Pending approval</option><option>Approved</option><option>Declined</option></select></div>
      <div className="table-scroll"><table><thead><tr>{canReview && <th>STUDENT</th>}<th>REQUEST</th><th>PROGRAMME</th><th>REQUESTED SESSION</th><th>REASON / COURSE</th><th>SUBMITTED</th><th>STATUS</th>{canReview && <th>ADMIN ACTION</th>}</tr></thead><tbody>{data?.requests.map((request) => <tr key={request.id}>{canReview && <td><b>{request.studentName}</b><small>{request.studentId}</small></td>}<td><b>{request.type} deferment</b><small>{request.id.slice(0, 8).toUpperCase()}</small></td><td>{request.programme}</td><td>{request.requestedSession}</td><td>{request.course && <b>{request.course} · </b>}{request.reason}{request.adminNote && <small>Review note: {request.adminNote}</small>}</td><td>{displayDate(request.submittedAt)}</td><td><span className={`badge ${statusTone(request.status)}`}>{request.status}</span>{request.reviewedAt && <small>Reviewed {displayDate(request.reviewedAt)}{request.reviewedBy ? ` by ${request.reviewedBy}` : ''}</small>}</td>{canReview && <td>{request.status === 'Pending approval' ? <div className="deferment-review-actions"><button className="button primary small" disabled={Boolean(reviewingId) || loading} onClick={() => void review(request, 'Approved')}><Check size={13}/>{reviewingId === request.id ? 'Saving…' : 'Approve'}</button><button className="button danger small" disabled={Boolean(reviewingId) || loading} onClick={() => { setReviewNote(''); setDeclineRequest(request) }}><X size={13}/> Decline</button></div> : <span className="muted">Decision recorded</span>}</td>}</tr>)}</tbody></table>
        {!loading && !data?.requests.length && <div className="deferment-empty"><CalendarClock size={24}/><b>{loadError ? 'Requests unavailable' : canReview ? 'No deferment requests found' : 'No deferment requests yet'}</b><p>{loadError ? 'Check your connection and try again.' : canReview ? 'Submitted requests will appear here for review.' : 'Submit a request when you need to defer your admission, semester, course or examination.'}</p>{canCreate && !loadError && <button className="button primary small" onClick={openRequest}><Plus size={13}/> New request</button>}</div>}
      </div>
      <div className="pagination"><span>Showing {data?.total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, data?.total ?? 0)} of {data?.total ?? 0} requests</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount || loading} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => !saving && setDialogOpen(false)}><form ref={dialogRef as React.RefObject<HTMLFormElement>} className="modal deferment-request-modal" role="dialog" aria-modal="true" aria-labelledby="deferment-form-title" onSubmit={(event) => void submitRequest(event)} onClick={(event) => event.stopPropagation()}>
      <div className="modal-head"><div><h2 id="deferment-form-title">New deferment request</h2><p>Your request will be saved to your institution record and reviewed by an authorised administrator.</p></div><button type="button" className="icon-button" aria-label="Close deferment request" disabled={saving} onClick={() => setDialogOpen(false)}><X size={18}/></button></div>
      <div className="deferment-request-identity"><span className="deferment-identity-icon"><GraduationCap size={17}/></span><span><b>{data?.student?.name}</b><small>{data?.student?.id} · {data?.student?.programme} · {data?.student?.level ?? 'Professional programme'}</small></span></div>
      <label className="form-label">What do you need to defer?<select required value={type} onChange={(event) => { setType(event.target.value as DefermentType); setCourse('') }}>{visibleTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label className="form-label">Requested academic session<select required value={requestedSession} onChange={(event) => { setRequestedSession(event.target.value); setCourse('') }}>{(data?.sessions ?? []).filter((session) => type !== 'Admission' || session > (data?.student?.entrySession ?? data?.currentSession ?? '')).map((session) => <option key={session}>{session}</option>)}</select></label>
      {(type === 'Course' || type === 'Examination') && <label className="form-label">{type === 'Course' ? 'Course' : 'Examination'}<select required value={course} onChange={(event) => setCourse(event.target.value)}><option value="" disabled>{deferableItems.length ? `Select an approved ${type.toLowerCase()}` : `No eligible ${type.toLowerCase()}s for ${requestedSession || 'this session'}`}</option>{deferableItems.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>{!deferableItems.length && <small className="muted">Only approved courses or published examinations available to you are listed.</small>}</label>}
      <label className="form-label">Reason<textarea required minLength={10} maxLength={4000} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why you are requesting this deferment"/></label>
      <div className="deferment-request-note"><ClipboardList size={15}/><span>{type === 'Admission' ? 'Submitting this request does not change your admission record. If approved, your student record will be updated to show the requested entry session.' : 'Submitting this request does not change your academic record. Approval records the decision; contact your administrator about any related enrolment, course or examination updates.'}</span></div>
      <div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="button primary" disabled={saving || ((type === 'Course' || type === 'Examination') && !deferableItems.length)}>{saving ? 'Submitting…' : 'Submit for approval'}</button></div>
    </form></div>}
    {declineRequest && <div className="modal-backdrop" onClick={() => !reviewingId && setDeclineRequest(null)}><form ref={declineDialogRef as React.RefObject<HTMLFormElement>} className="modal deferment-request-modal" role="dialog" aria-modal="true" aria-labelledby="deferment-decline-title" onSubmit={(event) => void confirmDecline(event)} onClick={(event) => event.stopPropagation()}>
      <div className="modal-head"><div><h2 id="deferment-decline-title">Decline request</h2><p>Give the student a short explanation for this decision.</p></div><button type="button" className="icon-button" disabled={Boolean(reviewingId)} aria-label="Close decline form" onClick={() => setDeclineRequest(null)}><X size={18}/></button></div>
      <p><b>{declineRequest.studentName}</b> · {declineRequest.type} deferment for {declineRequest.requestedSession}</p>
      <label className="form-label">Reason for declining<textarea autoFocus required minLength={5} maxLength={1000} rows={3} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Explain what the student should do next"/></label>
      <div className="modal-actions"><button type="button" className="button secondary" disabled={Boolean(reviewingId)} onClick={() => setDeclineRequest(null)}>Cancel</button><button type="submit" className="button danger" disabled={Boolean(reviewingId) || loading}>{reviewingId === declineRequest.id ? 'Saving…' : 'Confirm decline'}</button></div>
    </form></div>}
    {!canCreate && isStudent && !loading && !loadError && !data?.student && <p className="deferment-load-error" role="alert">No student record is linked to this account. Contact your administrator to fix your student account before submitting requests.</p>}
    {!canCreate && isStudent && data?.student && <p className="deferment-permission-note">Your account can view deferment requests but does not currently have permission to submit new ones.</p>}
  </div>
}
