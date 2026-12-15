import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, CheckCheck, Clock3, Download, Edit2, MapPin, Plus, RefreshCw, ShieldAlert, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { loadAttendanceDashboard, createAttendanceSession, editAttendanceSession, updateAttendanceSession, checkInToAttendance, updateStudentAttendance, type AttendanceDashboard, type AttendanceSession, type AttendanceMarkStatus } from './attendance-api'
import './attendance.css'

const dateToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const nextClassTimes = () => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const value = (name: string) => Number(parts.find((part) => part.type === name)?.value)
  const year = value('year'), month = value('month'), day = value('day'), nextHour = value('hour') + 1, hour = nextHour >= 23 ? 24 : nextHour
  const startDate = new Date(Date.UTC(year, month - 1, day + Math.floor(hour / 24)))
  const dateValue = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  const timeValue = (value: number) => `${String(value % 24).padStart(2, '0')}:00`
  return { classDate: dateValue(startDate), startTime: timeValue(hour), endTime: timeValue(hour + 1) }
}
const fmtDate = (value: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
const errText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
const emptySessions: AttendanceSession[] = []

export default function AttendancePage(_props: { role: Role; actorName: string }) {
  const [data, setData] = useState<AttendanceDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [hybridCheckIn, setHybridCheckIn] = useState<{ sessionId: string; method: 'On-site' | 'Virtual' | '' }>({ sessionId: '', method: '' })
  const [showSchedule, setShowSchedule] = useState(false)
  const [editingSessionId, setEditingSessionId] = useState('')
  const [programmeFilter, setProgrammeFilter] = useState('All programmes')
  const [reportFilter, setReportFilter] = useState<'All students' | 'Follow-up required'>('All students')
  const [offeringProgramme, setOfferingProgramme] = useState('')
  const [locationBusy, setLocationBusy] = useState(false)
  const [form, setForm] = useState({ offeringId: '', ...nextClassTimes(), location: '', studyMode: 'On-site', emailNotifications: false, useFence: true, latitude: '', longitude: '', radius: '100' })
  const refresh = useCallback(async (quiet = false, forceNetwork = false) => {
    if (!quiet) setLoading(true)
    try { const result = await loadAttendanceDashboard(forceNetwork); setData(result); setError(''); setSelectedId((current) => result.sessions.some((session) => session.id === current) ? current : result.sessions[0]?.id ?? '') }
    catch (reason) { setError(errText(reason)) }
    finally { if (!quiet) setLoading(false) }
  }, [])
  useEffect(() => { void refresh(true); const timer = window.setInterval(() => { if (document.visibilityState === 'visible' && document.hasFocus()) void refresh(true, true) }, 20000); return () => window.clearInterval(timer) }, [refresh])

  async function refreshClasses() {
    setRefreshing(true)
    try { await refresh(true, true) } finally { setRefreshing(false) }
  }

  const sessions = data?.sessions ?? emptySessions
  const availableOfferingProgrammes = useMemo(() => [...new Set((data?.offerings ?? []).map((item) => item.programme).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [data?.offerings])
  const availableOfferings = useMemo(() => (data?.offerings ?? []).filter((item) => !offeringProgramme || item.programme === offeringProgramme), [data?.offerings, offeringProgramme])
  const selected = sessions.find((item) => item.id === selectedId) ?? null
  const visibleSessions = useMemo(() => programmeFilter === 'All programmes' ? sessions : sessions.filter((item) => item.programme === programmeFilter), [programmeFilter, sessions])
  const reports = data?.reports ?? []
  const visibleReports = reportFilter === 'All students' ? reports : reports.filter((row) => row.flagged)
  const followUpStudentCount = new Set(reports.filter((row) => row.flagged).map((row) => row.studentId)).size
  const closeModal = () => { if (!busy) setShowSchedule(false) }
  const scheduleDialogRef = useDialogAccessibility<HTMLFormElement>(showSchedule, closeModal)

  function useLiveLocation() {
    if (!navigator.geolocation || !window.isSecureContext) { toast.error('Live location requires browser location access on a secure connection.'); return }
    setLocationBusy(true)
    navigator.geolocation.getCurrentPosition((position) => {
      setForm((current) => ({ ...current, latitude: position.coords.latitude.toFixed(6), longitude: position.coords.longitude.toFixed(6) }))
      setLocationBusy(false)
      toast.success('Current coordinates added to the class geofence.')
    }, (reason) => {
      setLocationBusy(false)
      toast.error(reason.code === reason.PERMISSION_DENIED ? 'Allow location access in your browser to use your current position.' : reason.code === reason.TIMEOUT ? 'Location lookup timed out. Try again or enter the coordinates manually.' : 'Could not determine your location. Try again or enter the coordinates manually.')
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  }

  async function schedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!data) return
    setBusy(true)
    try {
      if (['On-site', 'Hybrid'].includes(form.studyMode) && form.useFence && (!form.latitude.trim() || !form.longitude.trim() || !Number.isFinite(Number(form.latitude)) || Math.abs(Number(form.latitude)) > 90 || !Number.isFinite(Number(form.longitude)) || Math.abs(Number(form.longitude)) > 180)) { toast.error('Enter valid venue coordinates or use your live location.'); return }
      const geofence = ['On-site', 'Hybrid'].includes(form.studyMode) && form.useFence ? { latitude: Number(form.latitude), longitude: Number(form.longitude), radiusMeters: Number(form.radius) } : undefined
      const input = { classDate: form.classDate, startTime: form.startTime, endTime: form.endTime, location: form.location.trim(), studyMode: form.studyMode, emailNotifications: form.emailNotifications, ...(geofence ? { geofence } : {}) }
      const result = editingSessionId ? await editAttendanceSession(editingSessionId, input) : await createAttendanceSession({ offeringId: form.offeringId, ...input })
      toast.success(editingSessionId ? 'Class schedule updated' : 'Class scheduled'); setShowSchedule(false); setEditingSessionId(''); await refresh(); setSelectedId(result.id)
    } catch (reason) { toast.error(errText(reason)) } finally { setBusy(false) }
  }

  async function openScheduleEditor(session?: AttendanceSession) {
    if (session) {
      const sessionId = session.id
      let editableSession = session
      setBusy(true)
      try {
        const latest = await loadAttendanceDashboard(true)
        setData(latest)
        const currentSession = latest.sessions.find((item) => item.id === sessionId)
        if (!currentSession || currentSession.status !== 'Scheduled' || !currentSession.canManage) {
          toast.error('This class is no longer available to edit. The class list has been refreshed; select an upcoming scheduled class.')
          return
        }
        editableSession = currentSession
      } catch (reason) {
        toast.error(errText(reason))
        return
      } finally {
        setBusy(false)
      }
      setEditingSessionId(editableSession.id)
      setOfferingProgramme(editableSession.programme)
      setForm({ offeringId: editableSession.courseId, classDate: editableSession.date, startTime: editableSession.startTime, endTime: editableSession.endTime, location: editableSession.location, studyMode: editableSession.studyMode, emailNotifications: editableSession.emailNotifications, useFence: Boolean(editableSession.geoFence), latitude: editableSession.geoFence?.latitude === undefined ? '' : String(editableSession.geoFence.latitude), longitude: editableSession.geoFence?.longitude === undefined ? '' : String(editableSession.geoFence.longitude), radius: String(editableSession.geoFence?.radiusMeters ?? 100) })
    } else {
      setEditingSessionId('')
      setOfferingProgramme('')
      setForm({ offeringId: '', ...nextClassTimes(), location: '', studyMode: 'On-site', emailNotifications: false, useFence: true, latitude: '', longitude: '', radius: '100' })
    }
    setShowSchedule(true)
  }

  async function setSessionStatus(session: AttendanceSession, status: 'open' | 'close') {
    setBusy(true)
    try { await updateAttendanceSession(session.id, status); toast.success(status === 'open' ? 'Attendance register opened' : 'Attendance register closed'); await refresh(true) }
    catch (reason) { toast.error(errText(reason)) } finally { setBusy(false) }
  }

  async function studentCheckIn(session: AttendanceSession) {
    setBusy(true)
    try {
      const method = session.studyMode === 'Hybrid' ? (hybridCheckIn.sessionId === session.id ? hybridCheckIn.method : '') : session.studyMode
      if (method !== 'On-site' && method !== 'Virtual') { toast.error('Choose whether you are attending online or on-site.'); return }
      let position: GeolocationPosition | null = null
      if (method === 'On-site' && session.geoFence) position = await new Promise((resolve, reject) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }) : reject(new Error('Location access is unavailable in this browser.')))
      const result = await checkInToAttendance(session.id, position ? { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy } : undefined, method)
      toast.success(result.status === 'Late' ? 'Attendance marked late' : 'Attendance marked present'); await refresh(true)
    } catch (reason) { toast.error(reason instanceof GeolocationPositionError ? 'Location permission is required to check in to this class.' : errText(reason)) } finally { setBusy(false) }
  }

  async function markStudent(sessionId: string, studentId: string, status: AttendanceMarkStatus) {
    setBusy(true)
    try { await updateStudentAttendance(sessionId, studentId, status); toast.success('Attendance updated'); await refresh(true) }
    catch (reason) { toast.error(errText(reason)) } finally { setBusy(false) }
  }

  function exportReport() {
    if (!data?.permissions.canExport) return
    const rows = data.reports.map((row) => [row.studentName, row.studentId, row.title, row.programme, row.level, row.session, row.classes, row.attended, row.absent, `${row.rate}%`, row.flagged ? 'Flagged' : ''])
    const csv = [['Student', 'Student ID', 'Course', 'Programme', 'Level', 'Session', 'Classes', 'Attended', 'Absent', 'Attendance rate', 'Follow-up'], ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `attendance-report-${dateToday()}.csv`; anchor.click(); URL.revokeObjectURL(url)
  }

  if (loading && !data) return <div className="page" aria-busy={loading}><PageHeading eyebrow="TEACHING & LEARNING" title="Class attendance" description="Loading attendance records…"/></div>
  if (!data) return <div className="page" aria-busy={loading}><PageHeading eyebrow="TEACHING & LEARNING" title="Class attendance" description="Attendance records could not be loaded." actions={<button className="button secondary" onClick={() => void refresh()}><RefreshCw size={15}/> Retry</button>}/><div className="card attendance-empty"><ShieldAlert/><b>Could not load attendance</b><p>{error || 'Please try again.'}</p></div></div>

  const totals = data.summary
  return <main className="page attendance-page">
      <PageHeading eyebrow="TEACHING & LEARNING" title={data.permissions.isStudent ? 'My class attendance' : 'Class attendance'} description={data.permissions.isStudent ? 'Your active classes, attendance registers and personal attendance record.' : 'Manage class registers, student attendance and follow-up across your institution.'} actions={<>{data.permissions.canExport && <button className="button secondary" onClick={exportReport}><Download size={15}/> Export report</button>}{data.permissions.canSchedule && <button className="button primary" onClick={() => openScheduleEditor()}><Plus size={16}/> Schedule class</button>}</>}/>
    {error && <div className="attendance-inline-error" role="alert">{error}<button className="button secondary" onClick={() => void refresh()}>Retry</button></div>}
    <section className="attendance-metrics">
      <div className="card"><span>{data.permissions.isStudent ? 'Completed classes' : 'Class sessions'}</span><b>{data.permissions.isStudent ? totals.closedClasses : totals.classes}</b><small>{totals.closedClasses} completed</small></div>
      <div className="card"><span>{data.permissions.isStudent ? 'Open registers' : 'Open registers'}</span><b>{totals.openRegisters}</b><small>{data.permissions.isStudent ? 'Classes accepting check-in' : 'Students can check in now'}</small></div>
      <div className="card"><span>{data.permissions.isStudent ? 'Classes attended' : 'Attendance entries'}</span><b>{data.permissions.isStudent ? totals.present + totals.late : totals.entries}</b><small>{totals.present} present · {totals.late} late · {totals.absent} absent</small></div>
      <div className="card"><span>{data.permissions.isStudent ? 'My attendance rate' : 'Attendance rate'}</span><b>{totals.attendanceRate}%</b><small>Across marked class sessions</small></div>
    </section>

    {!data.permissions.isStudent && <section className="card attendance-grading-settings"><div><b>Attendance and student follow-up</b><small>Students are flagged after 3 absences, or when attendance falls below 75% after at least 4 completed classes.</small></div><label>Programme<select className="select-small" value={programmeFilter} onChange={(event) => setProgrammeFilter(event.target.value)}><option>All programmes</option>{data.programmes.map((programme) => <option key={programme}>{programme}</option>)}</select></label></section>}

    <section className="attendance-workspace">
      <div className="card attendance-sessions"><div className="card-head"><div><h2>{data.permissions.isStudent ? 'My active classes' : 'Class registers'}</h2><p>Scheduled and completed classes for your permitted courses.</p></div><button className="button secondary small attendance-refresh-button" onClick={() => void refreshClasses()} aria-label="Refresh classes" disabled={refreshing}><RefreshCw size={14} className={refreshing ? 'attendance-refreshing' : undefined}/>{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>
        <div className="attendance-session-list">{visibleSessions.length ? visibleSessions.map((item) => <button key={item.id} className={`attendance-session ${selectedId === item.id ? 'selected' : ''}`} onClick={() => setSelectedId(item.id)}><span className="session-date"><b>{new Date(`${item.date}T00:00:00`).getDate()}</b><small>{new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(`${item.date}T00:00:00`))}</small></span><span className="session-summary"><b>{item.courseCode} · {item.courseTitle}</b><small>{fmtDate(item.date)} · {item.startTime}–{item.endTime} · {item.location}</small></span><span className={`badge ${item.status === 'Open' ? 'success' : item.status === 'Closed' ? 'neutral' : 'pending'}`}>{item.status}</span></button>) : <div className="attendance-empty compact"><CalendarDays size={25}/><b>No classes found</b><p>{data.permissions.isStudent ? 'Approved course classes will appear here.' : 'Schedule a class to create an attendance register.'}</p></div>}</div>
      </div>

      <div className="card attendance-register">{selected ? <>
        <div className="card-head register-head"><div><span className="eyebrow">{selected.programme} · {selected.level ?? 'Professional programme'} · {selected.semester}</span><h2>{selected.courseCode} · {selected.courseTitle}</h2><p><CalendarDays size={13}/>{fmtDate(selected.date)} · {selected.startTime}–{selected.endTime}<MapPin size={13}/>{selected.location}{selected.geoFence && <span className="badge">Geofenced · {selected.geoFence.radiusMeters}m</span>}</p></div><span className={`badge ${selected.status === 'Open' ? 'success' : selected.status === 'Closed' ? 'neutral' : 'pending'}`}>{selected.status}</span></div>
        {selected.canManage && selected.status === 'Scheduled' && <div className="attendance-edit-schedule"><button className="button secondary small" disabled={busy} onClick={() => openScheduleEditor(selected)}><Edit2 size={14}/> Edit class schedule</button></div>}
        {data.permissions.isStudent ? <div className="student-attendance-card"><span className="module-icon"><CheckCheck size={20}/></span><div><b>Your attendance</b>{selected.myMark ? <p>Marked <strong>{selected.myMark.status}</strong>{selected.myMark.attendanceMethod ? ` (${selected.myMark.attendanceMethod === 'Virtual' ? 'online' : 'on-site'})` : ''} at {new Date(selected.myMark.markedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.</p> : selected.status === 'Open' && !selected.canCheckIn ? <><p>You need an approved registration for this course to check in. Review your registration or contact your registrar.</p><Link className="button secondary" to="/registration">Review course registration</Link></> : selected.status === 'Open' ? <><p>{selected.studyMode === 'Hybrid' ? 'Choose how you are attending. Location is requested only for on-site check-in.' : selected.geoFence ? 'Location verification is required. Allow location access while checking in and remain within the class geofence.' : 'Your tutor has opened this register. Check in while the class is in progress.'}</p>{selected.studyMode === 'Hybrid' && <label className="attendance-method-select">Attending<select value={hybridCheckIn.sessionId === selected.id ? hybridCheckIn.method : ''} onChange={(event) => setHybridCheckIn({ sessionId: selected.id, method: event.target.value as 'On-site' | 'Virtual' | '' })}><option value="">Choose attendance method</option><option value="On-site">On-site</option><option value="Virtual">Online</option></select></label>}<button className="button primary" disabled={busy || (selected.studyMode === 'Hybrid' && (hybridCheckIn.sessionId !== selected.id || !hybridCheckIn.method))} onClick={() => void studentCheckIn(selected)}><MapPin size={15}/>{busy ? 'Checking in…' : 'Mark my attendance'}</button></> : <p>{selected.status === 'Scheduled' ? 'Attendance has not been opened yet.' : 'No check-in was recorded for this completed class.'}</p>}</div></div> : <>
          <div className="register-controls"><span className="register-summary"><span><Users size={14}/>{selected.marks.length} marked</span><span><Check size={14}/>{selected.present} present</span><span><Clock3 size={14}/>{selected.late} late</span><span>{selected.absent} absent</span></span><div>{selected.canManage && selected.status === 'Scheduled' && <button className="button primary small" disabled={busy} onClick={() => void setSessionStatus(selected, 'open')}>Open register</button>}{selected.canManage && selected.status === 'Open' && <button className="button secondary small" disabled={busy} onClick={() => void setSessionStatus(selected, 'close')}>Close register</button>}</div></div>
          <div className="attendance-roster"><div className="roster-heading"><h3>Student register</h3><span>{selected.marks.length} registered</span></div>{selected.marks.length ? selected.marks.map((mark) => <div className="roster-row" key={mark.studentRecordId}><span className="roster-avatar">{mark.studentName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span className="roster-person"><b>{mark.studentName}</b><small>{mark.studentId} · {mark.programme} · {mark.level ?? 'Professional programme'}</small></span>{selected.canManage && selected.status === 'Open' ? <select aria-label={`Attendance status for ${mark.studentName}`} className="select-small" value={mark.status} disabled={busy} onChange={(event) => void markStudent(selected.id, mark.studentRecordId, event.target.value as AttendanceMarkStatus)}><option disabled>Not marked</option><option>Present</option><option>Late</option><option>Absent</option></select> : <span className={`badge ${mark.status === 'Present' ? 'success' : mark.status === 'Late' ? 'pending' : mark.status === 'Absent' ? 'danger' : 'neutral'}`}>{mark.status}</span>}</div>) : <div className="attendance-empty compact"><Users size={24}/><b>No eligible students</b><p>Only students with approved registrations in this course and delivery mode appear in the register.</p></div>}</div>
        </>}
      </> : <div className="attendance-empty"><CalendarDays size={30}/><b>Select a class register</b><p>Choose a class to see its schedule, check-in status or student register.</p></div>}</div>
    </section>

    {!data.permissions.isStudent && <section className="card attendance-report">
      <div className="card-head">
        <div><h2>Student attendance status</h2><p>Follow up with students who have at least 3 absences or attendance below 75% after 4 completed classes.</p></div>
        <div className="attendance-report-controls">
          <span className="badge danger">{followUpStudentCount} students need follow-up</span>
          <label>View<select className="select-small" value={reportFilter} onChange={(event) => setReportFilter(event.target.value as typeof reportFilter)}><option>All students</option><option>Follow-up required</option></select></label>
        </div>
      </div>
      <div className="attendance-report-table-wrap"><table className="data-table">
        <thead><tr><th>Student</th><th>Course</th><th>Programme</th><th>Classes</th><th>Attended</th><th>Absent</th><th>Rate</th><th>Status</th></tr></thead>
        <tbody>{visibleReports.map((row, index) => <tr key={row.studentId + '-' + row.title + '-' + index}>
          <td><Link to={'/students/' + encodeURIComponent(row.studentId)}>{row.studentName}</Link><small className="table-secondary">{row.studentId}</small></td><td>{row.title}</td><td>{row.programme}</td><td>{row.classes}</td><td>{row.attended}</td><td>{row.absent}</td><td>{row.rate}%</td><td>{row.flagged ? <span className="badge danger">Follow up</span> : <span className="badge success">On track</span>}</td>
        </tr>)}</tbody>
      </table>{visibleReports.length === 0 && <div className="attendance-empty compact"><CheckCheck size={24}/><b>{reportFilter === 'Follow-up required' ? 'No students need follow-up' : 'No completed attendance yet'}</b><p>{reportFilter === 'Follow-up required' ? 'Students below the attendance threshold will appear here.' : 'Close a register to generate class attendance analytics.'}</p></div>}</div>
    </section>}

    {showSchedule && <div className="attendance-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal() }}>
      <form ref={scheduleDialogRef} role="dialog" aria-modal="true" aria-labelledby="attendance-schedule-title" tabIndex={-1} className="card attendance-modal" onSubmit={(event) => void schedule(event)}>
        <div className="card-head"><div><h2 id="attendance-schedule-title">{editingSessionId ? 'Edit class schedule' : 'Schedule class'}</h2><p>{editingSessionId ? 'Update this upcoming class schedule.' : 'Create a class register for an active course offering.'}</p></div><button type="button" className="icon-button" aria-label="Close" onClick={closeModal}><X size={18}/></button></div>
        {!editingSessionId && <label>Programme<select value={offeringProgramme} onChange={(event) => { setOfferingProgramme(event.target.value); setForm((current) => ({ ...current, offeringId: '' })) }}><option value="">All available programmes</option>{availableOfferingProgrammes.map((item) => <option key={item}>{item}</option>)}</select></label>}
        {!editingSessionId && <label>Course offering<select required value={form.offeringId} onChange={(event) => { const selectedOffering = availableOfferings.find((item) => item.id === event.target.value); setForm((current) => ({ ...current, offeringId: event.target.value, studyMode: selectedOffering?.studyModes[0] ?? 'On-site', useFence: (selectedOffering?.studyModes[0] ?? 'On-site') !== 'Virtual' })) }}><option value="">Select course</option>{availableOfferingProgrammes.filter((program) => !offeringProgramme || program === offeringProgramme).map((program) => <optgroup key={program} label={program}>{availableOfferings.filter((item) => item.programme === program).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title} — {item.level ?? 'Professional programme'} · {item.academicSession} · {item.semester}</option>)}</optgroup>)}</select></label>}
        {!editingSessionId && (data.offerings.length === 0 ? <div className="attendance-offerings-empty"><b>No active course offerings</b><span>Create or activate a course offering in Course registration before scheduling attendance.</span><Link to="/registration" className="button secondary small">Open course registration</Link></div> : availableOfferings.length === 0 ? <small>No active offerings are available for this programme.</small> : <small>{availableOfferings.length} active course offering{availableOfferings.length === 1 ? '' : 's'} available{offeringProgramme ? ` in ${offeringProgramme}` : ` across ${availableOfferingProgrammes.length} programme${availableOfferingProgrammes.length === 1 ? '' : 's'}`}.</small>)}
        {editingSessionId && selected && <div className="attendance-offerings-empty"><b>{selected.courseCode} / {selected.courseTitle}</b><span>{selected.programme} / {selected.academicSession} / {selected.semester}</span></div>}
        <label className="attendance-email-toggle"><input type="checkbox" checked={form.emailNotifications} disabled={!data.emailNotificationsAvailable && !form.emailNotifications} onChange={(event) => setForm((current) => ({ ...current, emailNotifications: event.target.checked }))}/><span><b>Email students about this class</b><small>Off by default. When enabled, email every student with an approved registration for this course and delivery mode. Editing the class with this enabled sends an updated schedule email.</small>{!data.emailNotificationsAvailable && <small className="attendance-email-unavailable">Email delivery is not configured. Contact your system administrator to enable it.</small>}</span></label>
        <div className="attendance-form-grid"><label>Class date<input type="date" required min={dateToday()} value={form.classDate} onChange={(event) => setForm({ ...form, classDate: event.target.value })}/></label><label>Delivery mode<select value={form.studyMode} onChange={(event) => setForm((current) => ({ ...current, studyMode: event.target.value, useFence: event.target.value !== 'Virtual' }))}>{[...new Set([...(data.offerings.find((item) => item.id === form.offeringId)?.studyModes ?? [form.studyMode]), 'Hybrid'])].map((mode) => <option key={mode}>{mode}</option>)}</select></label><label>Starts<input type="time" required value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })}/></label><label>Ends<input type="time" required value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })}/></label></div>
        <label>{form.studyMode === 'Hybrid' ? 'Class venue and meeting link' : 'Class location'}<input required maxLength={240} placeholder={form.studyMode === 'Virtual' ? 'e.g. https://meet.example.com/class' : form.studyMode === 'Hybrid' ? 'e.g. Main Hall, Room 204 · https://meet.example.com/class' : 'e.g. Main Hall, Room 204'} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })}/></label>
        {['On-site', 'Hybrid'].includes(form.studyMode) && <div className="attendance-geofence-config"><label className="attendance-geofence-toggle"><input type="checkbox" checked={form.useFence} onChange={(event) => setForm({ ...form, useFence: event.target.checked })}/><span><b>{form.studyMode === 'Hybrid' ? 'Verify on-site check-in location' : 'Require location check-in'}</b><small>{form.studyMode === 'Hybrid' ? 'Online check-in does not request location. On-site students outside the boundary cannot check in.' : 'Students outside the class boundary cannot mark attendance.'}</small></span></label>{form.useFence && <><div className="attendance-live-location"><span>Set the venue boundary using your current position or enter coordinates manually.</span><button type="button" className="button secondary small" onClick={useLiveLocation} disabled={locationBusy}><MapPin size={14}/>{locationBusy ? 'Finding location...' : 'Use live location'}</button></div><div className="attendance-form-grid"><label>Latitude<input type="number" required step="any" min="-90" max="90" placeholder="6.5244" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })}/></label><label>Longitude<input type="number" required step="any" min="-180" max="180" placeholder="3.3792" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })}/></label></div><label>Boundary radius (metres)<input type="number" required min="20" max="5000" step="1" value={form.radius} onChange={(event) => setForm({ ...form, radius: event.target.value })}/></label><small>Coordinates are checked by the server when students check in. Location access is requested only when you choose Use live location.</small></>}</div>}
        <div className="attendance-modal-foot"><span>Only approved students in this course and mode can mark attendance.</span><button type="button" className="button secondary" disabled={busy} onClick={closeModal}>Cancel</button><button className="button primary" disabled={busy || !form.offeringId || (!editingSessionId && !data.offerings.length)}>{busy ? (editingSessionId ? 'Saving...' : 'Scheduling...') : editingSessionId ? 'Save changes' : 'Schedule class'}</button></div>
      </form>
    </div>}
  </main>
}
