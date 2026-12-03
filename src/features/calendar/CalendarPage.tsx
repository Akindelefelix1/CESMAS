import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Clock3, MapPin, Plus, Search, X, Pencil, Check, Ban, Users } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { calendarStorageKey, getCalendarEvents, saveCalendarEvent, type CalendarEvent } from './calendar-store'
import { students as registeredStudents } from '@/mocks/data'
import { getApplicantSession, getApplicationCycle } from '@/features/admissions/applicant-auth'
import { getTutorAssignments } from '@/features/academics/tutor-assignments'
import './calendar-page.css'
import './meeting-conflicts.css'

const scopeTypes = ['Institution-wide', 'Academic session', 'Cohort', 'Faculty', 'Department', 'Programme', 'Staff group', 'Student group', 'Other']
const categories = ['Academic', 'Registration', 'Examination', 'Admissions', 'Finance', 'Staff', 'Student life', 'Holiday', 'Other']
const today = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}
function findLectureConflicts(startDate: string, endDate: string, startTime: string, endTime: string) {
  const coveredDays = new Set<string>()
  const cursor = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  for (let count = 0; cursor <= end && count < 370; count++, cursor.setDate(cursor.getDate() + 1)) coveredDays.add(cursor.toLocaleDateString('en-US', { weekday: 'long' }))
  return getTutorAssignments().flatMap((staff) => (staff.fixedLectureTimes ?? []).filter((slot) => coveredDays.has(slot.day) && startTime < slot.endTime && endTime > slot.startTime).map((slot) => ({ ...slot, tutorName: staff.tutorName })))
}
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat('en-NG', options).format(new Date(`${date}T12:00:00`))
const registeredCohorts = [...new Set(registeredStudents.map((student) => `${student.programme} · ${student.level}`))]

export default function CalendarPage({ role, actorName = role }: { role: string; actorName?: string }) {
  const canManage = role === 'Institution Administrator' || role === 'Registrar'
  const isTutor = role === 'Class Tutor'
  const canSchedule = canManage || isTutor
  const [events, setEvents] = useState<CalendarEvent[]>(getCalendarEvents)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [scheduleType, setScheduleType] = useState<'Event' | 'Class'>('Event')
  const admittedApplicant = getApplicantSession()
  const applicantCycle = admittedApplicant ? getApplicationCycle(admittedApplicant.cycleSlug) : undefined
  const applicantProgramme = admittedApplicant?.programme
  const applicantAcademicSession = applicantCycle?.academicSession
  const cohortOptions = [...new Set([...registeredCohorts, ...(admittedApplicant?.status === 'Accepted' ? [`${admittedApplicant.programme} · 100 Level`] : [])])]
  const [studentCohort, setStudentCohort] = useState(() => admittedApplicant?.status === 'Accepted' ? `${admittedApplicant.programme} · 100 Level` : cohortOptions[0] ?? '')
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All categories')
  const [scopeFilter, setScopeFilter] = useState('All scopes')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Academic')
  const [scopeType, setScopeType] = useState('Institution-wide')
  const [scopeName, setScopeName] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [academicSession, setAcademicSession] = useState('2026/2027')
  const [cohort, setCohort] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [allDay, setAllDay] = useState(false)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'Published' | 'Draft'>('Published')
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const eventStatuses = useRef<Map<string, CalendarEvent['status']>>(new Map(getCalendarEvents().map((event) => [event.id, event.status] as const)))

  useEffect(() => {
    const refreshCalendar = (change: StorageEvent) => {
      if (change.key !== calendarStorageKey) return
      const latest = getCalendarEvents()
      if (canManage) {
        latest.filter((event) => event.eventType === 'Class' && event.status === 'Pending approval' && eventStatuses.current.get(event.id) !== 'Pending approval').forEach((event) => {
          toast.info('Class schedule needs approval', { description: `${event.title} · ${event.cohort} · requested by ${event.createdBy}` })
        })
      }
      if (role === 'Student') {
        latest.filter((event) => event.eventType === 'Class' && event.status === 'Published' && event.cohort === studentCohort && eventStatuses.current.get(event.id) !== 'Published').forEach((event) => {
          toast.info('New cohort class scheduled', { description: `${event.title} · ${dateLabel(event.startDate)} · ${event.startTime || 'All day'}${event.location ? ` · ${event.location}` : ''}` })
        })
      }
      eventStatuses.current = new Map(latest.map((event) => [event.id, event.status] as const))
      setEvents(latest)
    }
    window.addEventListener('storage', refreshCalendar)
    return () => window.removeEventListener('storage', refreshCalendar)
  }, [role, studentCohort, canManage])

  const visibleEvents = useMemo(() => events.filter((event) =>
    (canManage || (isTutor && event.eventType === 'Class' && event.createdBy === actorName) || (event.eventType === 'Class' ? (role === 'Student' || isTutor) && event.status === 'Published' && event.cohort === studentCohort : event.status === 'Published' && (role !== 'Student' && role !== 'Applicant' || event.scopeType === 'Institution-wide' || (event.scopeType === 'Academic session' && event.scopeName === applicantAcademicSession) || (event.scopeType === 'Programme' && event.scopeName === applicantProgramme) || (event.scopeType === 'Cohort' && event.scopeName === studentCohort))))
    &&
    `${event.title} ${event.category} ${event.scopeType} ${event.scopeName} ${event.academicSession} ${event.cohort} ${event.location}`.toLowerCase().includes(query.trim().toLowerCase())
    && (categoryFilter === 'All categories' || event.category === categoryFilter)
    && (scopeFilter === 'All scopes' || event.scopeType === scopeFilter)
  ).sort((a, b) => {
    const aPast = a.endDate < today()
    const bPast = b.endDate < today()
    if (aPast !== bPast) return aPast ? 1 : -1
    return a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime)
  }), [events, query, categoryFilter, scopeFilter, canManage, isTutor, role, studentCohort, actorName, applicantAcademicSession, applicantProgramme])

  const closeDialog = () => setDialogOpen(false)
  const resetForm = () => {
    setEditingEvent(null)
    setScheduleType('Event')
    setCourseCode('')
    setTitle(''); setCategory('Academic'); setScopeType('Institution-wide'); setScopeName(''); setAcademicSession('2026/2027'); setCohort('')
    setStartDate(today()); setEndDate(today()); setAllDay(false); setStartTime('09:00'); setEndTime('10:00'); setLocation(''); setDescription(''); setStatus('Published')
  }
  const openClassForm = () => {
    resetForm(); setScheduleType('Class'); setScopeType('Cohort'); setScopeName(studentCohort || registeredCohorts[0] || ''); setCohort(studentCohort || registeredCohorts[0] || ''); setCategory('Academic'); setDialogOpen(true)
  }
  const editEvent = (event: CalendarEvent) => {
    setScheduleType(event.eventType ?? 'Event')
    setEditingEvent(event); setTitle(event.title); setCategory(event.category); setScopeType(event.scopeType); setScopeName(event.scopeName === 'All institution' || event.scopeType === 'Academic session' ? '' : event.scopeName)
    setAcademicSession(event.academicSession); setCohort(event.cohort); setStartDate(event.startDate); setEndDate(event.endDate); setAllDay(event.allDay)
    setStartTime(event.startTime || '09:00'); setEndTime(event.endTime || '10:00'); setLocation(event.location); setDescription(event.description); setStatus(event.status === 'Published' ? 'Published' : 'Draft'); setCourseCode(event.courseCode ?? ''); setDialogOpen(true)
  }
  const createEvent = () => {
    if (title.trim().length < 3) { toast.error('Enter an event title'); return }
    if (!startDate || !endDate || endDate < startDate) { toast.error('Choose a valid start and end date'); return }
    if (!allDay && startDate === endDate && endTime <= startTime) { toast.error('The end time must be after the start time'); return }
    if (scheduleType === 'Class' && !(cohort || scopeName).trim()) { toast.error('Select the cohort for this class'); return }
    if (scheduleType === 'Event' && !['Institution-wide', 'Academic session'].includes(scopeType) && !scopeName.trim()) { toast.error('Enter the cohort, unit or group this event applies to'); return }
    const publicationStatus = scheduleType === 'Class' && isTutor ? 'Pending approval' as const : scheduleType === 'Class' && editingEvent?.status === 'Pending approval' ? 'Pending approval' as const : status
    const event: CalendarEvent = {
      id: editingEvent?.id ?? `CAL-${Date.now()}`, title: title.trim(), category, scopeType: scheduleType === 'Class' ? 'Cohort' : scopeType,
      scopeName: scheduleType === 'Class' ? (cohort || scopeName).trim() : scopeType === 'Institution-wide' ? 'All institution' : scopeType === 'Academic session' ? academicSession.trim() : scopeName.trim(),
      academicSession: academicSession.trim(), cohort: scheduleType === 'Class' ? (cohort || scopeName).trim() : cohort.trim(), startDate, endDate,
      startTime: allDay ? '' : startTime, endTime: allDay ? '' : endTime, allDay,
      location: location.trim(), description: description.trim(), status: publicationStatus,
      eventType: scheduleType,
      ...(scheduleType === 'Class' && courseCode.trim() ? { courseCode: courseCode.trim() } : {}),
      createdBy: editingEvent?.createdBy ?? actorName,
      approvalStatus: scheduleType === 'Class' ? isTutor || publicationStatus === 'Pending approval' ? 'Pending approval' : publicationStatus === 'Published' ? 'Approved' : editingEvent?.approvalStatus ?? 'Not required' : 'Not required',
      ...(scheduleType === 'Class' && !isTutor && publicationStatus === 'Published'
        ? { reviewedBy: actorName }
        : editingEvent?.reviewedBy ? { reviewedBy: editingEvent.reviewedBy } : {}),
      ...(scheduleType === 'Class' && !isTutor && editingEvent?.reviewNote ? { reviewNote: editingEvent.reviewNote } : {}),
    }
    setEvents(saveCalendarEvent(event)); closeDialog(); resetForm()
    toast.success(scheduleType === 'Class' && isTutor ? 'Class request sent for approval' : editingEvent ? 'Calendar event updated' : status === 'Published' ? scheduleType === 'Class' ? 'Class published' : 'Calendar event published' : 'Calendar event saved as draft')
  }

  const reviewClass = (event: CalendarEvent, approved: boolean) => {
    const eventWithoutReviewNote: CalendarEvent = { ...event }
    delete eventWithoutReviewNote.reviewNote
    const updated: CalendarEvent = { ...eventWithoutReviewNote, status: approved ? 'Published' : 'Draft', approvalStatus: approved ? 'Approved' : 'Rejected', reviewedBy: actorName, ...(approved ? {} : { reviewNote: 'Please revise the proposed class details and resubmit.' }) }
    setEvents(saveCalendarEvent(updated))
    toast.success(approved ? 'Class approved and cohort notified' : 'Class request returned to tutor', { description: approved ? `${event.cohort} can now see the approved schedule.` : 'The tutor can review and resubmit this schedule.' })
  }

  const approvalQueue = events.filter((event) => event.eventType === 'Class' && event.status === 'Pending approval')
  const tutorSubmissions = events.filter((event) => isTutor && event.eventType === 'Class' && event.createdBy === actorName && event.status !== 'Published')
  const cohortClasses = events.filter((event) => event.eventType === 'Class' && event.status === 'Published' && event.cohort === studentCohort).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime))
  const meetingLectureConflicts = canManage && scheduleType === 'Event' && category === 'Staff' && !allDay && startDate && endDate && endTime > startTime ? findLectureConflicts(startDate, endDate, startTime, endTime) : []

  return <div className="page calendar-page">
    <PageHeading eyebrow="INSTITUTION CALENDAR" title="Academic calendar" description={isTutor ? 'Schedule a class for your cohort. An administrator must approve it before students are notified.' : 'Plan detailed events and cohort classes. Tutor-submitted classes require administrator approval before students are notified.'} actions={<>{canSchedule && <button className="button secondary" onClick={openClassForm}><Plus size={15}/> Schedule class</button>}{canManage && <button className="button primary" onClick={() => { resetForm(); setScheduleType('Event'); setDialogOpen(true) }}><Plus size={15}/> Create calendar event</button>}</>}/>
    {(role === 'Student' || isTutor) && <section className="card cohort-notification-panel"><div><span className="cohort-notification-icon"><Users size={17}/></span><span><b>{role === 'Student' ? 'Class notifications' : 'Cohort schedule'}</b><small>{cohortClasses.filter((event) => event.endDate >= today()).length} approved class{cohortClasses.filter((event) => event.endDate >= today()).length === 1 ? '' : 'es'} for this cohort</small></span></div>{role === 'Student' && admittedApplicant?.status === 'Accepted' ? <span className="cohort-fixed-label">Your cohort · {studentCohort}</span> : <label>{role === 'Student' ? 'Preview cohort' : 'Cohort'}<select className="select-small" aria-label="Choose cohort calendar" value={studentCohort} onChange={(event) => setStudentCohort(event.target.value)}>{cohortOptions.map((item) => <option key={item}>{item}</option>)}</select></label>}</section>}
    {role === 'Student' && cohortClasses.filter((event) => event.endDate >= today()).length > 0 && <section className="card cohort-class-notifications"><div className="cohort-class-notifications-heading"><span className="cohort-notification-icon"><CalendarDays size={16}/></span><div><h2>Approved class schedules for your cohort</h2><p>These classes have been approved by the institution.</p></div></div>{cohortClasses.filter((event) => event.endDate >= today()).slice(0, 4).map((event) => <article key={event.id}><div><b>{event.title}{event.courseCode ? ` · ${event.courseCode}` : ''}</b><small>{dateLabel(event.startDate)}{event.endDate !== event.startDate ? ` – ${dateLabel(event.endDate)}` : ''} · {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}</small></div>{event.location && <span><MapPin size={12}/>{event.location}</span>}</article>)}</section>}
    {canManage && approvalQueue.length > 0 && <section className="card class-approval-panel"><div className="class-approval-heading"><span><CalendarDays size={17}/></span><div><h2>Class schedules awaiting approval</h2><p>Students are notified only after you approve a tutor’s schedule.</p></div><b>{approvalQueue.length}</b></div><div className="class-approval-list">{approvalQueue.map((event) => <article key={event.id}><div><b>{event.title}{event.courseCode ? ` · ${event.courseCode}` : ''}</b><small>{event.cohort} · {dateLabel(event.startDate)} · {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`} · Requested by {event.createdBy}</small>{event.location && <small>{event.location}</small>}</div><div><button className="button secondary small" onClick={() => editEvent(event)}>Review</button><button className="button secondary small approval-reject" onClick={() => reviewClass(event, false)}><Ban size={13}/> Return</button><button className="button primary small" onClick={() => reviewClass(event, true)}><Check size={13}/> Approve & notify</button></div></article>)}</div></section>}
    {isTutor && tutorSubmissions.length > 0 && <section className="card tutor-submission-panel"><h2>My class requests</h2>{tutorSubmissions.map((event) => <div key={event.id}><span className={`badge ${event.status === 'Pending approval' ? 'pending' : 'neutral'}`}>{event.approvalStatus === 'Rejected' ? 'Returned for changes' : event.status}</span><b>{event.title}</b><small>{event.cohort} · {dateLabel(event.startDate)}{event.reviewNote ? ` · ${event.reviewNote}` : ''}</small>{event.status !== 'Published' && <button className="button secondary small" onClick={() => editEvent(event)}><Pencil size={12}/> Edit request</button>}</div>)}</section>}
    <section className="calendar-summary-grid"><div className="card calendar-summary"><span className="calendar-summary-icon"><CalendarDays size={17}/></span><span><small>Published events</small><b>{events.filter((event) => event.status === 'Published').length}</b></span></div><div className="card calendar-summary"><span className="calendar-summary-icon amber"><Clock3 size={17}/></span><span><small>Upcoming events</small><b>{events.filter((event) => event.status === 'Published' && event.endDate >= today()).length}</b></span></div>{canManage && <><div className="card calendar-summary"><span className="calendar-summary-icon purple"><Clock3 size={17}/></span><span><small>Draft events</small><b>{events.filter((event) => event.status === 'Draft').length}</b></span></div><div className="card calendar-summary"><span className="calendar-summary-icon amber"><Users size={17}/></span><span><small>Classes to approve</small><b>{approvalQueue.length}</b></span></div></>}</section>
    <section className="card calendar-events-panel"><div className="calendar-events-heading"><div><h2>{canManage ? 'Institution schedule' : 'Upcoming schedule'}</h2><p>{canManage ? 'Publish institution dates or target a selected session, cohort, unit or group.' : 'Review published institution events and schedules for academic groups.'}</p></div></div><div className="calendar-filters"><label className="searchbox calendar-search"><Search size={15}/><input aria-label="Search calendar events" placeholder="Search events, groups or locations" value={query} onChange={(event) => setQuery(event.target.value)}/></label><select className="select-small" aria-label="Filter calendar by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><select className="select-small" aria-label="Filter calendar by scope" value={scopeFilter} onChange={(event) => setScopeFilter(event.target.value)}><option>All scopes</option>{scopeTypes.map((item) => <option key={item}>{item}</option>)}</select></div>
      {visibleEvents.length ? <div className="calendar-event-list">{visibleEvents.map((event) => <article className="calendar-event" key={event.id}><div className="calendar-event-date"><b>{dateLabel(event.startDate, { day: 'numeric' })}</b><span>{dateLabel(event.startDate, { month: 'short' })}</span></div><div className="calendar-event-content"><div className="calendar-event-title">{event.eventType === 'Class' && <span className="badge class-type-badge">Class</span>}<h3>{event.title}{event.courseCode ? ` · ${event.courseCode}` : ''}</h3><span className={`badge ${event.status === 'Published' ? 'success' : event.status === 'Pending approval' ? 'pending' : 'neutral'}`}>{event.status}</span>{(canManage || (isTutor && event.createdBy === actorName)) && <button className="icon-button calendar-edit-button" aria-label={`Edit ${event.title}`} onClick={() => editEvent(event)}><Pencil size={13}/></button>}</div><div className="calendar-event-meta"><span className="calendar-category">{event.category}</span><span>{event.scopeType}: {event.scopeName}</span>{event.academicSession && <span>{event.academicSession}{event.cohort ? ` · ${event.cohort}` : ''}</span>}<span><Clock3 size={12}/>{event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}{event.endDate !== event.startDate ? ` · through ${dateLabel(event.endDate)}` : ''}</span>{event.location && <span><MapPin size={12}/>{event.location}</span>}</div>{event.reviewNote && isTutor && <p className="calendar-review-note">Admin feedback: {event.reviewNote}</p>}{event.description && <p>{event.description}</p>}</div></article>)}</div> : <div className="calendar-empty"><CalendarDays size={22}/><b>{events.length ? 'No events match those filters' : isTutor ? 'No class requests yet' : 'No calendar events yet'}</b><span>{events.length ? 'Try changing your search or filters.' : canManage ? 'Create a detailed event or review a tutor’s class request.' : isTutor ? 'Schedule a class for your cohort and send it for approval.' : 'Your institution has not published any calendar events yet.'}</span></div>}
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={closeDialog}><section ref={dialogRef} className="modal calendar-event-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-event-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="calendar-event-title">{editingEvent ? `Edit ${scheduleType.toLowerCase()}` : scheduleType === 'Class' ? 'Schedule a cohort class' : 'Create calendar event'}</h2><p>{scheduleType === 'Class' && isTutor ? 'This class request goes to an administrator. Students are notified after approval.' : 'Choose the audience, timing and details for this event.'}</p></div><button className="icon-button" onClick={closeDialog} aria-label="Close event form"><X size={18}/></button></div>
      <div className="calendar-form-grid"><label className="form-label wide">{scheduleType === 'Class' ? 'Class title / topic' : 'Event title'}<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={scheduleType === 'Class' ? 'e.g. CSC 301 · Data Structures lecture' : 'e.g. First semester examinations begin'}/></label>{scheduleType === 'Class' && <><label className="form-label">Course code (optional)<input value={courseCode} onChange={(event) => setCourseCode(event.target.value)} placeholder="e.g. CSC 301"/></label><label className="form-label">Cohort<input list="calendar-cohorts" value={cohort} onChange={(event) => { setCohort(event.target.value); setScopeName(event.target.value) }} placeholder="Choose or enter a cohort"/><datalist id="calendar-cohorts">{cohortOptions.map((item) => <option key={item} value={item}/>)}</datalist></label></>}{scheduleType === 'Event' && <><label className="form-label">Category<select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Audience scope<select value={scopeType} onChange={(event) => setScopeType(event.target.value)}>{scopeTypes.map((item) => <option key={item}>{item}</option>)}</select></label></>}
      {scheduleType === 'Event' && scopeType !== 'Institution-wide' && scopeType !== 'Academic session' && <label className="form-label">{scopeType} name<input value={scopeName} onChange={(event) => setScopeName(event.target.value)} placeholder={`Enter ${scopeType.toLowerCase()} name`}/></label>}
      <label className="form-label">Academic session<input list="calendar-sessions" value={academicSession} onChange={(event) => setAcademicSession(event.target.value)} placeholder="e.g. 2026/2027"/><datalist id="calendar-sessions"><option value="2026/2027"/><option value="2027/2028"/><option value="2028/2029"/></datalist></label>
      {scheduleType === 'Event' && <label className="form-label">Cohort (optional)<input value={cohort} onChange={(event) => setCohort(event.target.value)} placeholder="e.g. 300 Level · Computer Science"/></label>}<label className="form-label">Start date<input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); if (endDate < event.target.value) setEndDate(event.target.value) }}/></label><label className="form-label">End date<input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)}/></label>
      <label className="form-label calendar-all-day"><input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)}/> All day event</label>{!allDay && <><label className="form-label">Start time<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)}/></label><label className="form-label">End time<input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)}/></label>{meetingLectureConflicts.length > 0 && <div className="lecture-conflict-notice"><b>Overlaps with fixed lecture times</b>{meetingLectureConflicts.map((item) => <span key={`${item.tutorName}-${item.id}`}>{item.tutorName} · {item.day} {item.startTime}–{item.endTime} · {item.title} ({item.cohort})</span>)}</div>}</>}
      <label className="form-label">Location (optional)<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Venue or online link"/></label>{scheduleType === 'Event' && <label className="form-label">Publication status<select value={status} onChange={(event) => setStatus(event.target.value as 'Published' | 'Draft')}><option>Published</option><option>Draft</option></select></label>}<label className="form-label wide">Details / notes<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={scheduleType === 'Class' ? 'Add learning objectives, preparation or joining instructions' : 'Add agenda, instructions, deadlines or other useful details'}/></label></div>
      <div className="modal-actions"><button className="button secondary" onClick={closeDialog}>Cancel</button><button className="button primary" onClick={createEvent}>{scheduleType === 'Class' && isTutor ? 'Submit for approval' : editingEvent ? 'Save changes' : scheduleType === 'Class' ? 'Publish class' : status === 'Published' ? 'Publish event' : 'Save draft'}</button></div>
    </section></div>}
  </div>
}
