import { useEffect, useState, type FormEvent } from 'react'
import { CalendarClock, Check, Clock3, Download, Ellipsis, Eye, MapPin, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog, { type ActionDialogItem } from '@/shared/ActionDialog'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { bookOfficeHour, cancelOfficeHour, cancelOfficeHourBooking, deleteOfficeHour, loadOfficeHours, saveOfficeHour, type OfficeHourSlot, type OfficeHoursDashboard } from './office-hours-api'
import './office-hours.css'

const pageSize = 15
const localDate = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` }
const displayDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
const displayTime = (value: string) => { const [hour, minute] = value.split(':').map(Number); return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(Date.UTC(2020, 0, 1, hour, minute))) }
const csvCell = (value: string) => `"${(/^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`
type SlotForm = { staffId: string; course: string; date: string; startTime: string; endTime: string; mode: 'In person' | 'Online'; location: string; meetingLink: string }
const blankForm = (): SlotForm => ({ staffId: '', course: '', date: localDate(), startTime: '09:00', endTime: '09:30', mode: 'In person', location: '', meetingLink: '' })

export default function OfficeHoursPage() {
  const [data, setData] = useState<OfficeHoursDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [staffFilter, setStaffFilter] = useState('All staff')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [bookingSlot, setBookingSlot] = useState<OfficeHourSlot | null>(null)
  const [actionSlot, setActionSlot] = useState<OfficeHourSlot | null>(null)
  const [bookingNote, setBookingNote] = useState('')
  const [form, setForm] = useState<SlotForm>(blankForm())
  const [editing, setEditing] = useState<string>()
  const [saving, setSaving] = useState(false)
  const { confirm, dialog } = useConfirmDialog()

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void loadOfficeHours({ page, pageSize, search, status, staffId: staffFilter }).then((result) => { if (active) { setData(result); setStaffFilter((current) => current === 'All staff' || result.staff.some((item) => item.id === current) ? current : 'All staff'); if (page > Math.max(1, result.totalPages)) setPage(Math.max(1, result.totalPages)) } })
      .catch((cause) => { if (active) { setData(null); setError(cause instanceof Error ? cause.message : 'Could not load office hours.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refreshKey, page, search, status, staffFilter])

  const reload = () => { setLoading(true); setError(''); setRefreshKey((value) => value + 1) }
  const permissions = data?.permissions
  const rows = data?.slots ?? []
  const pages = Math.max(1, data?.totalPages ?? 0)

  const openCreate = () => { setEditing(undefined); setForm({ ...blankForm(), staffId: permissions?.canAssignStaff ? data?.staff[0]?.id ?? '' : permissions?.currentStaffId ?? '' }); setDialogOpen(true) }
  const openEdit = (slot: OfficeHourSlot) => { setEditing(slot.id); setForm({ staffId: slot.staffId, course: slot.course, date: slot.date, startTime: slot.startTime, endTime: slot.endTime, mode: slot.mode, location: slot.location, meetingLink: slot.meetingLink ?? '' }); setDialogOpen(true) }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!permissions?.canManage || saving) return
    setSaving(true)
    try { await saveOfficeHour({ ...(permissions.canAssignStaff ? { staffId: form.staffId } : {}), course: form.course.trim(), date: form.date, startTime: form.startTime, endTime: form.endTime, mode: form.mode, location: form.location.trim(), meetingLink: form.meetingLink.trim() }, editing); setDialogOpen(false); reload(); toast.success(editing ? 'Office hour updated' : 'Office hour published') }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not save office hour.') }
    finally { setSaving(false) }
  }
  const remove = async (slot: OfficeHourSlot) => {
    if (!await confirm({ title: 'Delete office hour slot?', description: `Delete ${slot.staffName}'s ${displayDate(slot.date)} appointment slot?`, confirmLabel: 'Delete slot', destructive: true })) return
    try { await deleteOfficeHour(slot.id); reload(); toast.success('Office hour slot deleted') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not delete office hour slot.') }
  }
  const cancelSlot = async (slot: OfficeHourSlot) => {
    if (!await confirm({ title: 'Cancel this office hour?', description: `Students will no longer be able to book ${slot.staffName}'s slot on ${displayDate(slot.date)}.`, confirmLabel: 'Cancel slot', destructive: true })) return
    try { await cancelOfficeHour(slot.id); reload(); toast.success('Office hour slot cancelled') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not cancel office hour slot.') }
  }
  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!bookingSlot) return
    setSaving(true)
    try { await bookOfficeHour(bookingSlot.id, bookingNote.trim()); setBookingSlot(null); setBookingNote(''); reload(); toast.success('Appointment booked') }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not book appointment.') }
    finally { setSaving(false) }
  }
  const cancelBooking = async (slot: OfficeHourSlot) => {
    if (!await confirm({ title: 'Cancel your appointment?', description: `Cancel your appointment with ${slot.staffName} on ${displayDate(slot.date)}?`, confirmLabel: 'Cancel appointment', destructive: true })) return
    try { await cancelOfficeHourBooking(slot.id); reload(); toast.success('Appointment cancelled') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not cancel appointment.') }
  }
  const slotActions = (slot: OfficeHourSlot): ActionDialogItem[] => {
    const actions: ActionDialogItem[] = []
    if (permissions?.canBook && slot.status === 'Available') actions.push({ label: 'Book appointment', icon: <Check size={15}/>, onSelect: () => { setBookingSlot(slot); setBookingNote('') } })
    if (permissions?.canBook && slot.booking?.isMine) actions.push({ label: 'Cancel my booking', icon: <X size={15}/>, destructive: true, onSelect: () => void cancelBooking(slot) })
    if (permissions?.canManage && slot.status !== 'Booked') actions.push({ label: 'Edit slot', icon: <Pencil size={15}/>, onSelect: () => openEdit(slot) })
    if (permissions?.canManage && slot.status === 'Available') actions.push({ label: 'Cancel slot', icon: <X size={15}/>, destructive: true, onSelect: () => void cancelSlot(slot) })
    if (permissions?.canManage && slot.status !== 'Booked') actions.push({ label: 'Delete slot', icon: <Trash2 size={15}/>, destructive: true, onSelect: () => void remove(slot) })
    if (permissions?.isStudent && slot.booking?.isMine && slot.meetingLink) actions.push({ label: 'Open meeting link', icon: <Eye size={15}/>, onSelect: () => { window.open(slot.meetingLink!, '_blank', 'noopener,noreferrer') } })
    return actions
  }
  const exportRows = async () => {
    const header = ['Staff', 'Role', 'Course', 'Date', 'Start', 'End', 'Mode', 'Location', 'Status', 'Student']
    const all: OfficeHourSlot[] = []
    const first = await loadOfficeHours({ page: 1, pageSize: 100, search, status, staffId: staffFilter })
    all.push(...first.slots)
    for (let exportPage = 2; exportPage <= first.totalPages; exportPage += 1) all.push(...(await loadOfficeHours({ page: exportPage, pageSize: 100, search, status, staffId: staffFilter })).slots)
    const lines = all.map((slot) => [slot.staffName, slot.staffRole, slot.course, slot.date, slot.startTime, slot.endTime, slot.mode, slot.location, slot.status, slot.booking?.studentName ?? ''].map(csvCell).join(','))
    const url = URL.createObjectURL(new Blob([[header.map(csvCell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'office-hours.csv'; link.click(); URL.revokeObjectURL(url)
  }

  return <div className="page office-hours-page" aria-busy={loading}>{dialog}<ActionDialog open={Boolean(actionSlot)} title={actionSlot ? `${actionSlot.staffName} office hour` : 'Office hour actions'} description={actionSlot ? `${displayDate(actionSlot.date)} · ${displayTime(actionSlot.startTime)}–${displayTime(actionSlot.endTime)}` : undefined} onClose={() => setActionSlot(null)} actions={actionSlot ? slotActions(actionSlot) : []}/>
    <PageHeading eyebrow="STUDENT SERVICES" title="Office hours" description={permissions?.isStudent ? 'Find a staff member and book an available appointment.' : 'Publish staff availability and manage student appointment bookings.'} actions={<div className="office-hours-heading-actions"><button className="button secondary" onClick={() => void exportRows()} disabled={!data?.total || loading}><Download size={14}/> Export</button>{permissions?.canManage && <button className="button primary" onClick={openCreate} disabled={loading || !data?.staff.length}><Plus size={15}/> Add office hour slot</button>}</div>}/>
    {error && <div className="office-hours-error" role="alert"><span>{error}</span><button className="button secondary small" onClick={reload}><RefreshCw size={13}/> Try again</button></div>}
    <section className="office-hours-metrics"><article className="card"><span>{permissions?.isStudent ? 'Staff available' : 'Teaching staff'}</span><b>{data?.summary.staff ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</b><small>Active institution accounts</small></article><article className="card"><span>{permissions?.isStudent ? 'Slots available' : 'Open slots'}</span><b>{data?.summary.open ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</b><small>Available to book</small></article><article className="card"><span>{permissions?.isStudent ? 'My bookings' : 'Appointments'}</span><b>{permissions?.isStudent ? data?.summary.bookings ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â' : data?.summary.bookings ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</b><small>{permissions?.isStudent ? 'Upcoming appointments' : 'Confirmed with students'}</small></article></section>
    <section className="card office-hours-workspace"><div className="office-hours-workspace-head"><div><h2>{permissions?.isStudent ? 'Available appointments' : 'Office hours workspace'}</h2><p>{permissions?.isStudent ? 'Choose an available time that works for you.' : 'Manage persisted slots and view confirmed bookings.'}</p></div><button className="icon-button" aria-label="Refresh office hours" onClick={reload} disabled={loading}><RefreshCw size={15}/></button></div>
      <div className="office-hours-filters"><label className="searchbox"><Search size={15}/><input aria-label="Search office hours" placeholder="Search staff, course or student" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option>All statuses</option><option>Available</option><option>Booked</option><option>Cancelled</option></select>{!permissions?.isStudent && <select className="select-small" aria-label="Filter by staff" value={staffFilter} onChange={(event) => { setStaffFilter(event.target.value); setPage(1) }}><option>All staff</option>{data?.staff.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>}</div>
      {loading ? <div className="office-hours-empty">Loading office hours from the institution APIÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</div> : !rows.length ? <div className="office-hours-empty"><CalendarClock size={23}/><b>{error ? 'Office hours unavailable' : permissions?.isStudent ? 'No appointments available' : 'No office hour slots found'}</b><span>{error || (permissions?.isStudent ? 'Published staff availability will appear here.' : 'Add a slot to publish staff availability to students.')}</span>{permissions?.canManage && !error && <button className="button primary small" onClick={openCreate}><Plus size={13}/> Add office hour slot</button>}</div> : <><div className="table-scroll"><table className="office-hours-table"><thead><tr><th>STAFF / APPOINTMENT</th><th>COURSE / DETAILS</th><th>DATE & TIME</th><th>STATUS</th>{permissions?.canManage && <th>BOOKING</th>}<th>ACTION</th></tr></thead><tbody>{rows.map((slot) => <tr key={slot.id}><td><b>{slot.staffName}</b><small>{slot.staffRole}</small></td><td>{slot.course || 'General consultation'}<small>{slot.mode === 'Online' ? slot.meetingLink || 'Online meeting' : <><MapPin size={11}/> {slot.location}</>}</small></td><td><b>{displayDate(slot.date)}</b><small><Clock3 size={11}/> {displayTime(slot.startTime)}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“{displayTime(slot.endTime)}</small></td><td><span className={`badge ${slot.status === 'Available' ? 'success' : slot.status === 'Booked' ? 'pending' : 'neutral'}`}>{slot.status}</span></td>{permissions?.canManage && <td>{slot.booking ? <><b>{slot.booking.studentName}</b><small>{slot.booking.note || 'No note supplied'}</small></> : <span className="muted">ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â</span>}</td>}<td><div className="office-hours-row-actions">{(permissions?.canBook && (slot.status === 'Available' || slot.booking?.isMine) || permissions?.canManage && slot.status !== 'Booked' || permissions?.isStudent && slot.booking?.isMine && slot.meetingLink) && <button className="button secondary small" aria-label={`Actions for ${slot.staffName} office hour`} onClick={() => setActionSlot(slot)}><Ellipsis size={14}/> Actions</button>}</div></td></tr>)}</tbody></table></div><footer className="office-hours-pagination"><span>Showing {(page - 1) * pageSize + 1}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“{Math.min(page * pageSize, data?.total ?? 0)} of {data?.total ?? 0} slots</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="button secondary small" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer></>}
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => !saving && setDialogOpen(false)}><form className="modal office-hours-modal" role="dialog" aria-modal="true" aria-labelledby="office-hours-form-title" onSubmit={(event) => void submit(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="office-hours-form-title">{editing ? 'Edit office hour slot' : 'Add office hour slot'}</h2><p>Published slots are visible to students who can book appointments.</p></div><button type="button" className="icon-button" aria-label="Close form" disabled={saving} onClick={() => setDialogOpen(false)}><X size={18}/></button></div>{permissions?.canAssignStaff && <label className="form-label">Staff member<select required value={form.staffId} onChange={(event) => setForm({ ...form, staffId: event.target.value })}><option value="">Choose staff from directory</option>{data?.staff.map((item) => <option key={item.id} value={item.id}>{item.name} Ãƒâ€šÃ‚Â· {item.role}</option>)}</select></label>}<label className="form-label">Course or appointment topic<input maxLength={160} value={form.course} onChange={(event) => setForm({ ...form, course: event.target.value })} placeholder="e.g. CSC 301 Ãƒâ€šÃ‚Â· Data Structures"/></label><div className="office-hours-form-grid"><label className="form-label">Date<input type="date" min={localDate()} required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })}/></label><label className="form-label">Meeting type<select value={form.mode} onChange={(event) => setForm({ ...form, mode: event.target.value as SlotForm['mode'] })}><option>In person</option><option>Online</option></select></label><label className="form-label">Starts<input type="time" required value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })}/></label><label className="form-label">Ends<input type="time" required value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })}/></label></div>{form.mode === 'In person' ? <label className="form-label">Office / location<input required maxLength={160} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="e.g. Block B, Room 14"/></label> : <label className="form-label">Meeting link<input type="url" value={form.meetingLink} onChange={(event) => setForm({ ...form, meetingLink: event.target.value })} placeholder="https://ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦"/></label>}<div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setDialogOpen(false)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'SavingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : editing ? 'Save changes' : 'Publish slot'}</button></div></form></div>}
    {bookingSlot && <div className="modal-backdrop" onClick={() => !saving && setBookingSlot(null)}><form className="modal office-hours-modal" role="dialog" aria-modal="true" aria-labelledby="office-hours-book-title" onSubmit={(event) => void book(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="office-hours-book-title">Book an appointment</h2><p>{bookingSlot.staffName} Ãƒâ€šÃ‚Â· {displayDate(bookingSlot.date)} Ãƒâ€šÃ‚Â· {displayTime(bookingSlot.startTime)}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“{displayTime(bookingSlot.endTime)}</p></div><button type="button" className="icon-button" aria-label="Close booking" disabled={saving} onClick={() => setBookingSlot(null)}><X size={18}/></button></div><p>{bookingSlot.course || 'General consultation'} Ãƒâ€šÃ‚Â· {bookingSlot.mode === 'Online' ? 'Online' : bookingSlot.location}</p><label className="form-label">What would you like to discuss? <small>(optional)</small><textarea rows={3} maxLength={1000} value={bookingNote} onChange={(event) => setBookingNote(event.target.value)} placeholder="Add a short note for the staff member"/></label><div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setBookingSlot(null)}>Back</button><button className="button primary" disabled={saving}>{saving ? 'BookingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : 'Confirm booking'}</button></div></form></div>}
  </div>
}

