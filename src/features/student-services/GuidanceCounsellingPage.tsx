import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarClock, Check, HeartHandshake, Plus, ShieldCheck, Trash2, UserRound, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { getApiAuth } from '@/features/auth/api-auth'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { cancelCounsellingRequest, createCounsellingCategory, createCounsellingRequest, loadCounselling, updateCounsellingCategory, updateCounsellingRequest, type CounsellingAvailabilityWindow, type CounsellingCategory, type CounsellingRequest, type CounsellingResponse, type CounsellingStatus } from './counselling-api'
import './counselling-workspace.css'

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const minDate = (timeZone = 'Africa/Lagos') => { const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''; return `${part('year')}-${part('month')}-${part('day')}` }
const maxDate = (timeZone = 'Africa/Lagos') => { const date = new Date(`${minDate(timeZone)}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + 90); return date.toISOString().slice(0, 10) }
const currentTime = (timeZone = 'Africa/Lagos') => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
const statusTone = (status: CounsellingStatus) => status === 'Confirmed' || status === 'Completed' ? 'success' : status === 'Requested' || status === 'Assigned' ? 'pending' : 'neutral'
const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
const appointmentSlots = (windows: CounsellingAvailabilityWindow[], dayOfWeek: number) => windows.filter((window) => window.dayOfWeek === dayOfWeek).flatMap((window) => {
  const start = Number(window.startTime.slice(0, 2)) * 60 + Number(window.startTime.slice(3))
  const end = Number(window.endTime.slice(0, 2)) * 60 + Number(window.endTime.slice(3))
  return Array.from({ length: Math.max(0, Math.floor((end - start) / 60)) }, (_, index) => {
    const minutes = start + index * 60
    const endMinutes = minutes + 60
    const format = (value: number) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
    return { startTime: format(minutes), endTime: format(endMinutes) }
  })
})

function AvailabilityWindowsEditor({ windows, onChange }: { windows: CounsellingAvailabilityWindow[]; onChange: (windows: CounsellingAvailabilityWindow[]) => void }) {
  const update = (index: number, changes: Partial<CounsellingAvailabilityWindow>) => onChange(windows.map((window, itemIndex) => itemIndex === index ? { ...window, ...changes } : window))
  return <fieldset className="counselling-availability-editor"><legend>Weekly booking slots</legend><p>Each time range gives students consecutive 60-minute appointment choices. Times use the institution time zone.</p>
    {windows.map((window, index) => <div className="counselling-availability-row" key={index}>
      <label className="form-label">Day<select value={window.dayOfWeek} onChange={(event) => update(index, { dayOfWeek: Number(event.target.value) })}>{weekdays.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}</select></label>
      <label className="form-label">Available from<input type="time" required value={window.startTime} onChange={(event) => update(index, { startTime: event.target.value })}/></label>
      <label className="form-label">Available until<input type="time" required value={window.endTime} onChange={(event) => update(index, { endTime: event.target.value })}/></label>
      <button type="button" className="icon-button danger-icon" aria-label={`Remove ${weekdays[window.dayOfWeek]} booking slot`} onClick={() => onChange(windows.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15}/></button>
    </div>)}
    <button type="button" className="button secondary small" onClick={() => onChange([...windows, { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' }])}><Plus size={13}/> Add day or time range</button>
  </fieldset>
}

export default function GuidanceCounsellingPage({ role }: { role: Role; actorName?: string }) {
  const isStudent = role === 'Student'
  const userId = getApiAuth()?.user.id ?? ''
  const [storedData, setStoredData] = useState<CounsellingResponse | null>(null)
  const [loadedContext, setLoadedContext] = useState('')
  const loadVersion = useRef(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [counsellor, setCounsellor] = useState('')
  const [description, setDescription] = useState('')
  const [availability, setAvailability] = useState<CounsellingAvailabilityWindow[]>([])
  const [editingAvailabilityId, setEditingAvailabilityId] = useState('')
  const [availabilityDraft, setAvailabilityDraft] = useState<CounsellingAvailabilityWindow[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [preferredDate, setPreferredDate] = useState('')
  const [preferredTime, setPreferredTime] = useState('')
  const [details, setDetails] = useState('')
  const [editingRequest, setEditingRequest] = useState<CounsellingRequest | null>(null)
  const [editStatus, setEditStatus] = useState<CounsellingStatus>('Assigned')
  const [editAssignee, setEditAssignee] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const formRef = useDialogAccessibility(formOpen, () => !saving && setFormOpen(false))
  const editRef = useDialogAccessibility(Boolean(editingRequest), () => !saving && setEditingRequest(null))

  const refresh = useCallback(async (requestedPage = page) => {
    const requestVersion = ++loadVersion.current
    setLoading(true)
    setLoadError('')
    try {
      const result = await loadCounselling(requestedPage)
      if (requestVersion !== loadVersion.current) return
      if (requestedPage > Math.max(1, result.totalPages)) { setPage(Math.max(1, result.totalPages)); return }
      setStoredData(result); setLoadedContext(`${userId}:${role}`)
    }
    catch (error) { if (requestVersion === loadVersion.current) { setStoredData(null); setLoadedContext(`${userId}:${role}`); setLoadError(error instanceof Error ? error.message : 'Could not load counselling workspace.') } }
    finally { if (requestVersion === loadVersion.current) setLoading(false) }
  }, [page, role, userId])

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(page) }, 0)
    return () => { window.clearTimeout(timer); loadVersion.current += 1 }
  }, [refresh, page, role])

  const context = `${userId}:${role}`
  const data = loadedContext === context ? storedData : null
  const isLoading = loading || loadedContext !== context
  const canManage = data?.permissions.canManage ?? false
  const canRequest = data?.permissions.canRequest ?? false
  const openForm = (categoryId = '') => {
    if (!canRequest || !data?.student) { toast.error('A student account linked to an active student record is required to request counselling.'); return }
    setSelectedCategory(categoryId); setPreferredDate(''); setPreferredTime(''); setDetails(''); setFormOpen(true)
  }

  const editAvailability = (category: CounsellingCategory) => {
    setEditingAvailabilityId((current) => current === category.id ? '' : category.id)
    setAvailabilityDraft(category.availability)
  }

  const saveAvailability = async (event: React.FormEvent<HTMLFormElement>, category: CounsellingCategory) => {
    event.preventDefault()
    setSaving(true)
    try { await updateCounsellingCategory(category.id, { availability: availabilityDraft }); setEditingAvailabilityId(''); toast.success('Booking slots updated'); await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update booking slots.') }
    finally { setSaving(false) }
  }

  const addCategory = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (categoryName.trim().length < 3 || counsellor.trim().length < 3) { toast.error('Enter a service name and responsible counsellor.'); return }
    if (!availability.length) { toast.error('Add at least one day and time range for booking.'); return }
    setSaving(true)
    try {
      await createCounsellingCategory({ name: categoryName.trim(), counsellor: counsellor.trim(), description: description.trim(), availability })
      setCategoryName(''); setCounsellor(''); setDescription(''); setAvailability([]); toast.success('Counselling request option created'); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create counselling option.') }
    finally { setSaving(false) }
  }

  const toggleCategory = async (category: CounsellingCategory) => {
    setSaving(true)
    try { await updateCounsellingCategory(category.id, { active: !category.active }); toast.success(category.active ? 'Counselling option deactivated' : 'Counselling option activated'); await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update counselling option.') }
    finally { setSaving(false) }
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedCategoryOption || !preferredDate || preferredDate < minDate(timeZone) || !selectedDateSlots.some((slot) => slot.startTime === preferredTime)) { toast.error('Choose one of the available future appointment slots.'); return }
    setSaving(true)
    try {
      await createCounsellingRequest({ categoryId: selectedCategory, preferredDate, preferredTime, details: details.trim() })
      setFormOpen(false); setPage(1); toast.success('Session request sent', { description: 'You can track the assignment and status here.' }); await refresh(1)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send counselling request.') }
    finally { setSaving(false) }
  }

  const openEdit = (request: CounsellingRequest) => { setEditingRequest(request); setEditStatus(request.status); setEditAssignee(request.assignedTo); setAdminNote(request.adminNote ?? '') }
  const saveRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingRequest) return
    if (editStatus === 'Declined' && adminNote.trim().length < 5) { toast.error('Add a short explanation when declining a request.'); return }
    setSaving(true)
    try {
      await updateCounsellingRequest(editingRequest.id, { status: editStatus, assignedTo: editAssignee.trim(), adminNote: adminNote.trim() })
      setEditingRequest(null); toast.success('Counselling request updated'); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update counselling request.') }
    finally { setSaving(false) }
  }

  const cancel = async (request: CounsellingRequest) => {
    setSaving(true)
    try { await cancelCounsellingRequest(request.id); toast.success('Counselling request cancelled'); await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not cancel counselling request.') }
    finally { setSaving(false) }
  }

  const categories = data?.categories ?? []
  const requests = data?.requests ?? []
  const activeCategories = categories.filter((category) => category.active)
  const selectedCategoryOption = activeCategories.find((category) => category.id === selectedCategory)
  const timeZone = data?.timeZone ?? 'Africa/Lagos'
  const bookedSlots = data?.bookedSlots ?? []
  const selectedDateSlots = preferredDate && selectedCategoryOption ? appointmentSlots(selectedCategoryOption.availability, new Date(`${preferredDate}T00:00:00Z`).getUTCDay()).filter((slot) => (preferredDate !== minDate(timeZone) || slot.startTime > currentTime(timeZone)) && !bookedSlots.some((booked) => booked.date === preferredDate && booked.counsellor.toLocaleLowerCase('en') === selectedCategoryOption.counsellor.toLocaleLowerCase('en') && slot.startTime < booked.endTime && booked.startTime < slot.endTime)) : []
  const selectedCategoryDays = selectedCategoryOption ? [...new Set(selectedCategoryOption.availability.map((window) => window.dayOfWeek))].sort((a, b) => a - b).map((day) => (weekdays[day] ?? 'Day').slice(0, 3)).join(', ') : ''
  return <div className="page counselling-workspace" aria-busy={isLoading}>
    <PageHeading eyebrow="STUDENT SERVICES" title="Guidance & counselling" description={canManage ? 'Configure confidential request options, route students to the right counsellor and manage session requests.' : 'Request a confidential session and follow its assignment and confirmation status.'} actions={canRequest ? <button className="button primary" disabled={isLoading || saving || !activeCategories.length} onClick={() => openForm()}><Plus size={15}/> Request a session</button> : undefined}/>
    {loadError && <div className="counselling-load-error" role="alert"><span>{loadError}</span><button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    {isStudent && <div className="counselling-privacy-notice"><ShieldCheck size={18}/><span><b>Your request is private</b><small>Only your account and authorised counselling reviewers can access the details you submit.</small></span></div>}
    {canManage && <>
      <div className="counselling-summary" aria-busy={isLoading}><div className="card"><span>Active request options</span><b>{activeCategories.length}</b></div><div className="card"><span>Requests awaiting action</span><b>{data?.summary.awaiting ?? 0}</b></div><div className="card"><span>All session requests</span><b>{data?.summary.total ?? 0}</b></div></div>
      <section className="card counselling-config"><div className="card-head"><div><h2>Student request form options</h2><p>Create support categories, define weekly booking slots and route requests to counsellors.</p></div><HeartHandshake size={19}/></div><form className="counselling-category-form" onSubmit={(event) => void addCategory(event)}><label className="form-label">Service / request option<input required minLength={3} maxLength={120} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Financial hardship support"/></label><label className="form-label">Responsible counsellor<input required minLength={3} maxLength={120} value={counsellor} onChange={(event) => setCounsellor(event.target.value)} placeholder="Name or counselling office"/></label><label className="form-label wide">Student guidance<textarea maxLength={1000} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Explain what this counselling option is for"/></label><div className="wide"><AvailabilityWindowsEditor windows={availability} onChange={setAvailability}/></div><button className="button primary small" disabled={saving}><Plus size={14}/> Create request option</button></form><div className="counselling-category-list">{categories.map((category) => <article key={category.id}><span className="counselling-category-icon"><HeartHandshake size={16}/></span><div><b>{category.name}</b><small>{category.description || 'No student guidance added'}</small><small><UserRound size={12}/> Routed to {category.counsellor}</small><small>{category.availability.length} weekly booking range{category.availability.length === 1 ? '' : 's'} · {category.availability.map((window) => `${weekdays[window.dayOfWeek]!.slice(0, 3)} ${window.startTime}–${window.endTime}`).join(', ')}</small></div><span className={`badge ${category.active ? 'success' : 'neutral'}`}>{category.active ? 'Active' : 'Inactive'}</span><button className="button secondary small" disabled={saving} onClick={() => editAvailability(category)}>{editingAvailabilityId === category.id ? 'Close slots' : 'Edit slots'}</button><button className={`button small ${category.active ? 'secondary' : 'primary'}`} disabled={saving} onClick={() => void toggleCategory(category)}>{category.active ? 'Deactivate' : 'Activate'}</button>{editingAvailabilityId === category.id && <form className="counselling-availability-edit" onSubmit={(event) => void saveAvailability(event, category)}><AvailabilityWindowsEditor windows={availabilityDraft} onChange={setAvailabilityDraft}/><button type="submit" className="button primary small" disabled={saving || !availabilityDraft.length}>{saving ? 'Saving slots…' : 'Save booking slots'}</button></form>}</article>)}</div></section>
    </>}
    {!canManage && !isStudent && !loadError && !isLoading && <div className="card counselling-request-empty"><ShieldCheck size={22}/><b>Authorised counselling access required</b><span>Your role must be granted counselling review access by an institution administrator.</span></div>}
    {isStudent && !canRequest && data?.student && <p className="counselling-permission-note">Your account can view its counselling requests but does not have permission to submit new requests.</p>}
    {isStudent && !data?.student && !isLoading && !loadError && <p className="counselling-load-error" role="alert">No active student record is linked to this account. Contact your administrator before requesting counselling.</p>}
    <section className="card counselling-requests" aria-busy={isLoading}><div className="card-head"><div><h2>{canManage ? 'Session requests' : 'Your session requests'}</h2><p>{canManage ? 'Request details are confidential. Assign a counsellor and record each decision here.' : 'Review your requested time, assignment, status and staff updates.'}</p></div><span className="badge neutral">{requests.length} request{requests.length === 1 ? '' : 's'}</span></div>
      {isLoading && !data ? <div className="counselling-request-empty" role="status">Loading confidential requests…</div> : requests.length ? <div className="table-scroll"><table><thead><tr>{canManage && <th>STUDENT</th>}<th>SUPPORT REQUEST</th><th>PREFERRED SESSION ({timeZone})</th><th>ASSIGNED TO</th><th>STATUS</th>{canManage && <th>MANAGE</th>}{isStudent && <th> </th>}</tr></thead><tbody>{requests.map((request) => <tr key={request.id}>{canManage && <td><b>{request.studentName}</b><small>{request.studentId}</small></td>}<td><b>{request.categoryName}</b>{request.details && <small>{request.details}</small>}<small>{request.id.slice(0, 8).toUpperCase()}{request.adminNote ? ` · Staff: ${request.adminNote}` : ''}</small></td><td>{dateLabel(request.preferredDate)}<small>{request.preferredTime}–{request.preferredEndTime}</small></td><td>{request.assignedTo}</td><td><span className={`badge ${statusTone(request.status)}`}>{request.status}</span>{request.lastActionBy && <small>Last action by {request.lastActionBy}</small>}</td>{canManage && <td>{["Requested", "Assigned", "Confirmed"].includes(request.status) ? <button className="button secondary small" disabled={saving} onClick={() => openEdit(request)}>Manage</button> : <span className="muted">Closed</span>}</td>}{isStudent && <td>{(request.status === 'Requested' || request.status === 'Assigned') && <button className="text-link" disabled={saving} onClick={() => void cancel(request)}>Cancel request</button>}</td>}</tr>)}</tbody></table><div className="pagination"><span>Showing {(page - 1) * 30 + 1}–{Math.min(page * 30, data?.total ?? 0)} of {data?.total ?? 0} requests</span><div><button className="button secondary small" disabled={page <= 1 || isLoading || saving} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><button className="button secondary small" disabled={page >= (data?.totalPages ?? 1) || isLoading || saving} onClick={() => setPage((current) => Math.min(data?.totalPages ?? 1, current + 1))}>Next</button></div></div></div> : <div className="counselling-request-empty"><CalendarClock size={22}/><b>{loadError ? 'Requests unavailable' : canManage ? 'No counselling requests yet' : 'No session requests yet'}</b><span>{loadError ? 'Try again when your connection is restored.' : canManage ? 'Student requests will appear here for confidential review.' : 'Choose Request a session when you are ready to book confidential support.'}</span></div>}
    </section>
    {isStudent && <section className="card counselling-options"><div className="card-head"><div><h2>Available support</h2><p>Select the option that best matches the support you are looking for.</p></div></div><div>{activeCategories.map((category) => <article key={category.id}><span className="counselling-category-icon"><HeartHandshake size={16}/></span><span><b>{category.name}</b><small>{category.description}</small><small>Routed to {category.counsellor}</small></span><button className="text-link" disabled={!canRequest || isLoading} onClick={() => openForm(category.id)}>Request <Plus size={13}/></button></article>)}</div>{!activeCategories.length && <div className="counselling-request-empty">There are no request options available right now. Please check back later.</div>}</section>}
    {formOpen && <div className="modal-backdrop" onClick={() => !saving && setFormOpen(false)}><form ref={formRef as React.RefObject<HTMLFormElement>} className="modal counselling-request-modal" role="dialog" aria-modal="true" aria-labelledby="counselling-request-title" onSubmit={(event) => void submit(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="counselling-request-title">Request a confidential session</h2><p>Your selection routes the request to the relevant counselling contact.</p></div><button className="icon-button" type="button" disabled={saving} onClick={() => setFormOpen(false)} aria-label="Close request form"><X size={18}/></button></div><div className="counselling-student"><UserRound size={16}/><span><b>{data?.student?.name}</b><small>{data?.student?.id}</small></span></div><label className="form-label">Request category<select required value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); setPreferredDate(''); setPreferredTime('') }}><option value="">Choose a counselling category</option>{activeCategories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.counsellor}</option>)}</select><small>Choose the closest match from the available categories.</small></label>{selectedCategoryOption?.description && <p className="counselling-selected-hint">{selectedCategoryOption.description}</p>}<div className="counselling-form-grid"><label className="form-label">Preferred date<input required type="date" min={minDate(timeZone)} max={maxDate(timeZone)} disabled={!selectedCategoryOption} value={preferredDate} onChange={(event) => { const value = event.target.value; if (!value) { setPreferredDate(''); setPreferredTime(''); return } if (value < minDate(timeZone) || value > maxDate(timeZone)) { toast.error('Choose a date within the next 90 days in the institution time zone.'); return } const dayOfWeek = new Date(`${value}T00:00:00Z`).getUTCDay(); const slots = appointmentSlots(selectedCategoryOption?.availability ?? [], dayOfWeek).filter((slot) => (value !== minDate(timeZone) || slot.startTime > currentTime(timeZone)) && !bookedSlots.some((booked) => booked.date === value && booked.counsellor.toLocaleLowerCase('en') === selectedCategoryOption?.counsellor.toLocaleLowerCase('en') && slot.startTime < booked.endTime && booked.startTime < slot.endTime)); if (!slots.length) { toast.error(`No ${weekdays[dayOfWeek]!} slots are available for this category. Choose another date.`); setPreferredDate(''); setPreferredTime(''); return } setPreferredDate(value); setPreferredTime('') }}/><small>{selectedCategoryDays ? `Available days: ${selectedCategoryDays}.` : 'Choose a category to see available days.'}</small></label><label className="form-label">Available appointment time<select required disabled={!preferredDate || !selectedDateSlots.length} value={preferredTime} onChange={(event) => setPreferredTime(event.target.value)}><option value="">{preferredDate ? 'Choose a time slot' : 'Choose a date first'}</option>{selectedDateSlots.map((slot) => <option key={slot.startTime} value={slot.startTime}>{slot.startTime}–{slot.endTime}</option>)}</select><small>Appointments are 60 minutes. Times use {timeZone}.</small></label></div><label className="form-label">Anything you would like the counsellor to know (optional)<textarea maxLength={4000} rows={3} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Share only what you are comfortable sharing"/></label><div className="counselling-privacy-notice compact"><ShieldCheck size={16}/><span>Your message will be shared only with authorised counselling reviewers.</span></div><div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="button primary" disabled={saving || !selectedDateSlots.some((slot) => slot.startTime === preferredTime)}>{saving ? 'Sending…' : <><Check size={14}/> Send request</>}</button></div></form></div>}
    {editingRequest && <div className="modal-backdrop" onClick={() => !saving && setEditingRequest(null)}><form ref={editRef as React.RefObject<HTMLFormElement>} className="modal counselling-request-modal" role="dialog" aria-modal="true" aria-labelledby="counselling-manage-title" onSubmit={(event) => void saveRequest(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="counselling-manage-title">Manage session request</h2><p>{editingRequest.studentName} · {editingRequest.categoryName}</p></div><button className="icon-button" type="button" disabled={saving} onClick={() => setEditingRequest(null)} aria-label="Close request manager"><X size={18}/></button></div><label className="form-label">Assigned counsellor<input required minLength={3} maxLength={120} value={editAssignee} onChange={(event) => setEditAssignee(event.target.value)}/></label><label className="form-label">Request status<select value={editStatus} onChange={(event) => setEditStatus(event.target.value as CounsellingStatus)}>{['Requested', 'Assigned', 'Confirmed', 'Completed', 'Declined'].includes(editingRequest.status) && <option>{editingRequest.status}</option>}{(editingRequest.status === 'Requested' ? ['Assigned', 'Confirmed', 'Declined'] : editingRequest.status === 'Assigned' ? ['Confirmed', 'Declined'] : editingRequest.status === 'Confirmed' ? ['Completed', 'Declined'] : []).map((status) => <option key={status}>{status}</option>)}</select></label><label className="form-label">Staff note {editStatus === 'Declined' && '(required)'}<textarea maxLength={1000} minLength={editStatus === 'Declined' ? 5 : undefined} rows={3} value={adminNote} onChange={(event) => setAdminNote(event.target.value)} placeholder="Optional update for the student"/></label><div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setEditingRequest(null)}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save update'}</button></div></form></div>}
  </div>
}
