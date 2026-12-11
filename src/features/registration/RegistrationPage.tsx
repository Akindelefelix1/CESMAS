import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronRight, ClipboardList, Plus, Search, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { loadInstitutionDirectory, type InstitutionMember } from '@/features/auth/institution-members'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import type { Role } from '@/types'
import type { CourseOffering, CourseRegistrationStatus } from './registration-store'
import { createCourseOffering, loadCourseRoster, loadRegistrationDashboard, loadRegistrationPage, submitCourseSelections, updateCourseRegistration, type RegistrationDashboard, type RegistrationOffering, type RegistrationQuery, type RegistrationRow } from './registration-api'
import type { StudyMode } from '@/features/admissions/applicant-auth'
import './registration-page.css'

const semesters: CourseOffering['semester'][] = ['First semester', 'Second semester']
const statusOptions: CourseRegistrationStatus[] = ['Submitted', 'Approved', 'Needs changes']

function RegistrationMetric({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{note}</span></div></div>
}

function statusTone(status: CourseRegistrationStatus) {
  return status === 'Approved' ? 'success' : status === 'Submitted' ? 'pending' : 'neutral'
}

function safeCsvCell(value: string) {
  const safe = /^[\t\r ]*[=+@-]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

export default function RegistrationPage({ role }: { role: Role; actorName?: string }) {
  const [academicSession, setAcademicSession] = useState(() => {
    const year = new Date().getFullYear()
    return new Date().getMonth() >= 8 ? `${year}/${year + 1}` : `${year - 1}/${year}`
  })
  const [semester, setSemester] = useState<CourseOffering['semester']>('First semester')
  const [programme, setProgramme] = useState('All programmes')
  const [level, setLevel] = useState('All levels')
  const [search, setSearch] = useState('')
  const [dashboard, setDashboard] = useState<RegistrationDashboard | null>(null)
  const [sessionInitialized, setSessionInitialized] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([])
  const [selectedModes, setSelectedModes] = useState<Record<string, StudyMode>>({})
  const [courseFormOpen, setCourseFormOpen] = useState(false)
  const [courseCode, setCourseCode] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [courseProgramme, setCourseProgramme] = useState('')
  const [courseSession, setCourseSession] = useState(academicSession)
  const [courseLevel, setCourseLevel] = useState('100 Level')
  const selectedCourseProgramme = dashboard?.programmeOptions.find((item) => item.name === courseProgramme)
  const isProfessionalCourse = selectedCourseProgramme?.type === 'Professional'
  const [courseSemester, setCourseSemester] = useState<CourseOffering['semester']>('First semester')
  const [courseCredits, setCourseCredits] = useState('3')
  const [courseCapacity, setCourseCapacity] = useState('100')
  const [courseLecturer, setCourseLecturer] = useState('')
  const [lecturerOptions, setLecturerOptions] = useState<InstitutionMember[]>([])
  const [newCourseModes, setNewCourseModes] = useState<StudyMode[]>(['On-site', 'Virtual'])
  const [selectedCourse, setSelectedCourse] = useState<RegistrationOffering | null>(null)
  const [roster, setRoster] = useState<RegistrationRow[]>([])
  const [rosterBusy, setRosterBusy] = useState(false)
  const [rosterError, setRosterError] = useState('')
  const [rosterPage, setRosterPage] = useState(1)
  const [rosterTotal, setRosterTotal] = useState(0)
  const [rosterTotalPages, setRosterTotalPages] = useState(1)
  const rosterDialogRef = useDialogAccessibility<HTMLElement>(Boolean(selectedCourse), () => setSelectedCourse(null))
  const courseDialogRef = useDialogAccessibility<HTMLFormElement>(courseFormOpen, () => setCourseFormOpen(false))
  const query: RegistrationQuery = { academicSession, semester, programme, level }
  const isStudent = role === 'Student'

  const refresh = async () => {
    setLoading(true); setLoadError('')
    try {
      const result = await loadRegistrationDashboard(query)
      setDashboard(result)
      if (academicSession !== result.currentSession && !result.sessions.includes(academicSession)) setAcademicSession(result.currentSession)
      if (programme !== 'All programmes' && !result.programmes.includes(programme)) setProgramme('All programmes')
      if (level !== 'All levels' && !result.levels.includes(level)) setLevel('All levels')
    } catch (error) { setLoadError(error instanceof Error ? error.message : 'Could not load course registration.') }
    finally { setLoading(false) }
  }

  useEffect(() => { let active = true; setLoading(true); setLoadError(''); void loadRegistrationDashboard(query).then((result) => { if (active) { setDashboard(result); if (!sessionInitialized) { setSessionInitialized(true); if (academicSession !== result.currentSession) setAcademicSession(result.currentSession) } } }).catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load course registration.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [academicSession, semester, programme, level, sessionInitialized])
  useEffect(() => { let active = true; if (!isStudent) void loadInstitutionDirectory().then((result) => { if (active) setLecturerOptions(result.members.filter((member) => member.active && !['Student', 'Applicant', 'Parent / Sponsor', 'Alumnus'].includes(member.role))) }).catch(() => { if (active) setLecturerOptions([]) }); return () => { active = false } }, [isStudent])

  const offerings = dashboard?.offerings ?? []
  const student = dashboard?.student ?? null
  const registrations = dashboard?.registrations ?? []
  const visibleCourses = useMemo(() => offerings.filter((course) => `${course.code} ${course.title} ${course.programme} ${course.level} ${course.lecturer}`.toLowerCase().includes(search.trim().toLowerCase())), [offerings, search])
  const usedCredits = registrations.reduce((sum, row) => sum + row.course.credits, 0)
  const alreadyRegistered = new Map(registrations.map((row) => [row.courseId, row]))
  const selectedCredits = selectedCourseIds.reduce((sum, id) => sum + (alreadyRegistered.has(id) ? 0 : offerings.find((course) => course.id === id)?.credits ?? 0), 0)
  const selectedModesComplete = selectedCourseIds.every((id) => selectedModes[id] && offerings.find((course) => course.id === id)?.studyModes.includes(selectedModes[id]!))
  const currentOfferings = offerings.filter((course) => course.academicSession === academicSession && course.semester === semester)

  const changeSession = (value: string) => { setAcademicSession(value); setSelectedCourseIds([]); setSelectedModes({}) }
  const changeSemester = (value: string) => { setSemester(value as CourseOffering['semester']); setSelectedCourseIds([]); setSelectedModes({}) }
  const toggleCourse = (id: string) => {
    setSelectedCourseIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
    setSelectedModes((current) => { const next = { ...current }; if (id in next) delete next[id]; return next })
  }

  const submitSelections = async () => {
    if (!selectedCourseIds.length || !selectedModesComplete) return
    setSaving(true)
    try {
      await submitCourseSelections({ academicSession, semester, selections: selectedCourseIds.map((offeringId) => ({ offeringId, studyMode: selectedModes[offeringId]! })) })
      setSelectedCourseIds([]); setSelectedModes({}); toast.success('Course registration submitted', { description: 'Your course adviser can now review your selections.' }); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not submit course selections.') }
    finally { setSaving(false) }
  }

  const openCourseForm = () => {
    if (!dashboard?.programmes.length) { toast.error('Add programmes to the academic structure before creating course offerings.'); return }
    setCourseCode(''); setCourseTitle(''); setCourseProgramme(dashboard.programmes[0] ?? ''); setCourseLevel('100 Level'); setCourseSession(academicSession); setCourseSemester(semester); setCourseCredits('3'); setCourseCapacity('100'); setCourseLecturer(''); setNewCourseModes(['On-site', 'Virtual']); setCourseFormOpen(true)
  }

  const createOffering = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const credits = Number(courseCredits); const capacity = Number(courseCapacity)
    if (!newCourseModes.length) { toast.error('Choose at least one available study mode.'); return }
    setSaving(true)
    try {
      await createCourseOffering({ code: courseCode, title: courseTitle, programme: courseProgramme, level: isProfessionalCourse ? null : courseLevel, semester: courseSemester, academicSession: courseSession, credits, capacity, lecturer: courseLecturer, studyModes: newCourseModes })
      const nextQuery = { academicSession: courseSession, semester: courseSemester, programme: courseProgramme, level: isProfessionalCourse ? 'All levels' : courseLevel }
      const result = await loadRegistrationDashboard(nextQuery)
      setDashboard(result); setAcademicSession(courseSession); setSemester(courseSemester); setProgramme(courseProgramme); setLevel(isProfessionalCourse ? 'All levels' : courseLevel); setCourseFormOpen(false); toast.success('Course offering created')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create course offering.') }
    finally { setSaving(false) }
  }

  const openRoster = async (course: RegistrationOffering, page = 1) => {
    setSelectedCourse(course); setRoster([]); setRosterError(''); setRosterBusy(true); setRosterPage(page)
    try { const result = await loadCourseRoster(query, course.id, page); setRoster(result.registrations); setRosterTotal(result.total); setRosterTotalPages(Math.max(1, result.totalPages)) }
    catch (error) { setRosterError(error instanceof Error ? error.message : 'Could not load course roster.') }
    finally { setRosterBusy(false) }
  }

  const changeRegistrationStatus = async (registrationId: string, status: CourseRegistrationStatus) => {
    try {
      await updateCourseRegistration(registrationId, status); toast.success('Course registration status updated')
      if (selectedCourse) await openRoster(selectedCourse, rosterPage)
      await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update course registration.') }
  }

  const exportCsv = async () => {
    if (!dashboard?.permissions.canExport) return
    setSaving(true)
    try {
      const first = await loadRegistrationPage(query, 1)
      const rows = [...first.registrations]
      for (let page = 2; page <= first.totalPages; page++) rows.push(...(await loadRegistrationPage(query, page)).registrations)
      const header = ['Course code', 'Course title', 'Programme', 'Level', 'Student ID', 'Student', 'Study mode', 'Credits', 'Status', 'Session', 'Semester']
      const lines = rows.map((row) => [row.course.code, row.course.title, row.programme, row.level ?? 'Professional programme', row.studentId, row.studentName, row.studyMode, String(row.course.credits), row.status, row.academicSession, row.semester])
      const csv = [header, ...lines].map((line) => line.map(safeCsvCell).join(',')).join('\r\n')
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `course-registrations-${academicSession}-${semester.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(url); toast.success(`${rows.length} registrations exported`)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not export registrations.') }
    finally { setSaving(false) }
  }

  const courseCards = currentOfferings.map((course) => {
    const registration = alreadyRegistered.get(course.id)
    const isSelected = selectedCourseIds.includes(course.id)
    const full = course.registered >= course.capacity && !registration
    return { course, registration, isSelected, full }
  })

  if (loading && !dashboard) return <div className="page" aria-busy={loading}><PageHeading eyebrow="ACADEMIC SERVICES" title="Course registration" description="Loading course offerings and registration data from your institution."/></div>
  if (loadError && !dashboard) return <div className="page" aria-busy={loading}><PageHeading eyebrow="ACADEMIC SERVICES" title="Course registration unavailable" description={loadError} actions={<button className="button secondary" onClick={() => void refresh()}>Retry</button>}/></div>
  if (isStudent && !student) return <div className="page" aria-busy={loading}><PageHeading eyebrow="STUDENT SERVICES" title="Student record unavailable" description={loadError || 'No student record is linked to this account. Contact your institution.'}/></div>

  if (isStudent) return <div className="page registration-page student-registration-page" aria-busy={loading}>
    <PageHeading eyebrow="STUDENT SERVICES" title="Course registration" description={`Choose courses for ${student!.programme}${student!.level ? ` · ${student!.level}` : ' · Professional programme'}. Your submission goes to your course adviser for review.`}/>
    {loadError && <div className="registration-alert" role="alert">{loadError}<button className="text-link" onClick={() => void refresh()}>Retry</button></div>}
    <section className="metric-grid registration-metrics student-registration-metrics"><RegistrationMetric label="Selected courses" value={String(registrations.length)} note={`${usedCredits} credit units`} icon={<BookOpen size={17}/>} tone="blue"/><RegistrationMetric label="Awaiting review" value={String(registrations.filter((row) => row.status === 'Submitted').length)} note="submitted to your adviser" icon={<ClipboardList size={17}/>} tone="amber"/><RegistrationMetric label="Approved" value={String(registrations.filter((row) => row.status === 'Approved').length)} note="ready for the semester" icon={<Check size={17}/>} tone="green"/></section>
    <section className="card registration-student-card"><div className="registration-section-heading"><div><h2>Available courses</h2><p>{academicSession} · {semester} · Maximum 24 credits per semester</p></div><div className="registration-period-controls"><select className="select-small" aria-label="Academic session" value={academicSession} onChange={(event) => changeSession(event.target.value)}>{dashboard!.sessions.map((item) => <option key={item}>{item}</option>)}</select><select className="select-small" aria-label="Semester" value={semester} onChange={(event) => changeSemester(event.target.value)}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></div></div>
      <div className="student-course-list">{courseCards.length ? courseCards.map(({ course, registration, isSelected, full }) => <div className={`student-course-option ${registration && registration.status !== 'Needs changes' ? 'registered' : ''}`} key={course.id}><label className="student-course-choice"><input type="checkbox" checked={Boolean(registration && registration.status !== 'Needs changes') || isSelected} disabled={Boolean(registration && registration.status !== 'Needs changes') || full} onChange={() => toggleCourse(course.id)}/><span className="student-course-main"><b>{course.code} · {course.title}</b><small>{course.credits} credits · {course.lecturer} · {course.registered}/{course.capacity} seats{registration ? ` · ${registration.studyMode}` : ''}</small></span><span className={`badge ${registration ? statusTone(registration.status) : 'neutral'}`}>{registration?.status ?? (full ? 'Full' : 'Available')}</span></label>{isSelected && <label className="student-course-mode">Study mode<select required value={selectedModes[course.id] ?? ''} onChange={(event) => setSelectedModes((current) => ({ ...current, [course.id]: event.target.value as StudyMode }))}><option value="">Choose a mode</option>{course.studyModes.map((mode) => <option key={mode}>{mode}</option>)}</select></label>}{registration?.status === 'Needs changes' && <button className="button secondary small registration-resubmit" onClick={() => { setSelectedCourseIds((current) => current.includes(course.id) ? current : [...current, course.id]); setSelectedModes((current) => ({ ...current, [course.id]: registration.studyMode })) }}>Select to resubmit</button>}</div>) : <div className="registration-empty">No courses are offered for your programme and level in this session and semester. Contact your academic office.</div>}</div>
      <div className="registration-student-submit"><span>{selectedCourseIds.length} courses selected · {selectedCredits} new credits{selectedCourseIds.length > 0 && usedCredits + selectedCredits > 24 ? ' · Maximum course load is 24 credits' : ''}</span><button className="button primary" onClick={() => void submitSelections()} disabled={saving || selectedCourseIds.length === 0 || !selectedModesComplete || usedCredits + selectedCredits > 24}>{saving ? 'Submitting…' : 'Submit for adviser review'} <ArrowRight size={14}/></button></div>
    </section>
  </div>

  const analytics = visibleCourses.map((course) => ({ course, utilization: course.capacity ? Math.min(100, Math.round(course.registered / course.capacity * 100)) : 0 })).sort((a, b) => b.course.registered - a.course.registered || a.course.code.localeCompare(b.course.code))
  const topCourses = analytics.slice(0, 6)
  const maxCourseRegistrations = Math.max(1, ...topCourses.map((item) => item.course.registered))
  const reviewCount = visibleCourses.reduce((sum, course) => sum + course.submitted, 0)
  const registrationCount = visibleCourses.reduce((sum, course) => sum + course.registered, 0)
  const totalCredits = visibleCourses.reduce((sum, course) => sum + course.registered * course.credits, 0)
  return <div className="page registration-page" aria-busy={loading}>
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Course registration analytics" description="Manage programme-specific course offerings, review student selections, and monitor seats and credit loads." actions={<div className="registration-heading-actions">{dashboard!.permissions.canManageCourses && <button className="button secondary" onClick={openCourseForm}><Plus size={15}/> Add course offering</button>}{dashboard!.permissions.canExport && <button className="button secondary" onClick={() => void exportCsv()} disabled={saving}><ArrowDownToLine size={15}/> Export registrations</button>}</div>}/>
    {loadError && <div className="registration-alert" role="alert">{loadError}<button className="text-link" onClick={() => void refresh()}>Retry</button></div>}
    <section className="registration-filter-bar card"><label>Academic session<select className="select-small" value={academicSession} onChange={(event) => changeSession(event.target.value)}>{dashboard!.sessions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Semester<select className="select-small" value={semester} onChange={(event) => changeSemester(event.target.value)}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><label>Programme<select className="select-small" value={programme} onChange={(event) => setProgramme(event.target.value)}><option>All programmes</option>{dashboard!.programmes.map((item) => <option key={item}>{item}</option>)}</select></label><label>Level<select className="select-small" value={level} onChange={(event) => setLevel(event.target.value)}><option>All levels</option>{dashboard!.levels.map((item) => <option key={item}>{item}</option>)}</select></label></section>
    <section className="metric-grid registration-metrics"><RegistrationMetric label="Course registrations" value={String(registrationCount)} note={`${academicSession} · ${semester.toLowerCase()}`} icon={<ClipboardList size={17}/>} tone="blue"/><RegistrationMetric label="Students registered" value={String(dashboard!.summary.studentsRegistered)} note={`${registrationCount ? (registrationCount / Math.max(1, dashboard!.summary.studentsRegistered)).toFixed(1) : '0.0'} courses per student`} icon={<Users size={17}/>} tone="green"/><RegistrationMetric label="Awaiting adviser review" value={String(reviewCount)} note="submitted course selections" icon={<Check size={17}/>} tone="amber"/><RegistrationMetric label="Credit units selected" value={String(totalCredits)} note="across filtered registrations" icon={<BookOpen size={17}/>} tone="purple"/></section>
    <div className="registration-analytics-grid"><section className="card registration-chart-card"><div className="registration-section-heading"><div><h2>Enrollment by course</h2><p>Courses with the most student selections in this view</p></div></div>{topCourses.length ? <div className="course-enrollment-chart">{topCourses.map(({ course }) => <button className="course-enrollment-bar-row" key={course.id} onClick={() => void openRoster(course)}><span><b>{course.code}</b><small>{course.programme} · {course.title}</small></span><i><em style={{ width: `${course.registered / maxCourseRegistrations * 100}%` }}/></i><strong>{course.registered}</strong></button>)}</div> : <div className="registration-empty">No course offerings match these filters.</div>}</section>
      <section className="card registration-status-card"><div className="registration-section-heading"><div><h2>Review and study mode</h2><p>Course selection breakdown</p></div></div><div className="registration-status-list"><div><span className="registration-status-dot approved"/><span>Approved</span><b>{visibleCourses.reduce((sum, course) => sum + course.approved, 0)}</b></div><div><span className="registration-status-dot submitted"/><span>Submitted</span><b>{reviewCount}</b></div><div><span className="registration-status-dot changes"/><span>Needs changes</span><b>{visibleCourses.reduce((sum, course) => sum + course.changes, 0)}</b></div><div><span className="registration-status-dot onsite"/><span>On-site selections</span><b>{visibleCourses.reduce((sum, course) => sum + course.onSite, 0)}</b></div><div><span className="registration-status-dot virtual"/><span>Virtual selections</span><b>{visibleCourses.reduce((sum, course) => sum + course.virtual, 0)}</b></div></div><div className="registration-status-note">{analytics.filter((item) => item.utilization >= 85).length} courses are at 85% or more of their seat capacity.</div></section></div>
    <section className="card registration-courses-card"><div className="registration-section-heading"><div><h2>Course enrollment</h2><p>Compare student selections, study modes, review status and capacity by programme and level.</p></div></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={15}/><input aria-label="Search courses" placeholder="Search course, programme or lecturer" value={search} onChange={(event) => setSearch(event.target.value)}/></label></div><div className="table-scroll"><table><thead><tr><th>COURSE</th><th>PROGRAMME / LEVEL</th><th>LECTURER</th><th>AVAILABLE MODES</th><th>STUDENTS</th><th>REVIEW STATUS</th><th>SEAT CAPACITY</th><th/></tr></thead><tbody>{analytics.map(({ course, utilization }) => <tr key={course.id}><td><b>{course.code} · {course.title}</b><small>{course.credits} credit units</small></td><td>{course.programme}<small>{course.level ?? 'Professional programme'}</small></td><td>{course.lecturer}</td><td>{course.studyModes.join(' / ')}</td><td><b>{course.registered}</b><small>{course.approved} approved · {course.submitted} submitted</small></td><td><div className="registration-mini-status"><span>{course.approved} approved</span><span>{course.submitted} pending</span>{course.changes > 0 && <span>{course.changes} changes</span>}</div></td><td><div className="registration-capacity"><span>{course.registered} / {course.capacity} seats</span><i><em style={{ width: `${utilization}%` }}/></i></div></td><td><button className="button secondary small" onClick={() => void openRoster(course)}>View students <ChevronRight size={13}/></button></td></tr>)}</tbody></table>{loading && <div className="registration-empty">Refreshing course registration…</div>}{analytics.length === 0 && !loading && <div className="registration-empty">No course offerings match these filters.</div>}</div></section>
    {selectedCourse && <div className="modal-backdrop" onClick={() => setSelectedCourse(null)}><section ref={rosterDialogRef} className="modal registration-roster-dialog" role="dialog" aria-modal="true" aria-labelledby="registration-roster-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="registration-roster-title">{selectedCourse.code} · enrolled students</h2><p>{selectedCourse.title} · {selectedCourse.programme} · {selectedCourse.level ?? 'Professional programme'} · {selectedCourse.academicSession} · {selectedCourse.semester}</p></div><button className="icon-button" aria-label="Close course roster" onClick={() => setSelectedCourse(null)}><X size={18}/></button></div><div className="registration-roster-summary"><span><b>{rosterTotal}</b> student selections</span><span><b>{selectedCourse.credits}</b> credit units</span><span><b>{selectedCourse.capacity}</b> seat capacity</span></div><div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PROGRAMME / LEVEL</th><th>SUBMITTED</th><th>STUDY MODE</th><th>STATUS</th></tr></thead><tbody>{roster.map((row) => <tr key={row.id}><td><b>{row.studentName}</b><small>{row.studentId}</small></td><td>{row.programme}<small>{row.level ?? 'Professional programme'}</small></td><td>{row.submittedAt}</td><td>{row.studyMode}</td><td>{dashboard!.permissions.canReview ? <select className="select-small" aria-label={`Update ${row.studentName} status`} value={row.status} onChange={(event) => void changeRegistrationStatus(row.id, event.target.value as CourseRegistrationStatus)}>{statusOptions.map((item) => <option key={item}>{item}</option>)}</select> : <span className={`badge ${statusTone(row.status)}`}>{row.status}</span>}</td></tr>)}</tbody></table>{rosterBusy && <div className="registration-empty">Loading course roster…</div>}{rosterError && <div className="registration-empty" role="alert">{rosterError}</div>}{!rosterBusy && !rosterError && roster.length === 0 && <div className="registration-empty">No students have selected this course for the chosen session and semester.</div>}</div><div className="pagination"><span>Showing {roster.length ? (rosterPage - 1) * 100 + 1 : 0}–{Math.min(rosterPage * 100, rosterTotal)} of {rosterTotal}</span><div><button className="button secondary small" disabled={rosterPage <= 1 || rosterBusy} onClick={() => void openRoster(selectedCourse, rosterPage - 1)}>Previous</button><button className="button secondary small" disabled={rosterPage >= rosterTotalPages || rosterBusy} onClick={() => void openRoster(selectedCourse, rosterPage + 1)}>Next</button></div></div></section></div>}
    {courseFormOpen && <div className="modal-backdrop" onClick={() => setCourseFormOpen(false)}><form ref={courseDialogRef} className="modal registration-course-dialog" role="dialog" aria-modal="true" aria-labelledby="registration-course-title" onSubmit={(event) => void createOffering(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="registration-course-title">Add course offering</h2><p>Academic programmes use levels; professional programmes use their configured short duration.</p></div><button type="button" className="icon-button" aria-label="Close course form" onClick={() => setCourseFormOpen(false)}><X size={18}/></button></div><label className="form-label">Course code<input autoFocus required minLength={3} maxLength={24} value={courseCode} onChange={(event) => setCourseCode(event.target.value)} placeholder="e.g. CSC 401"/></label><label className="form-label">Course title<input required minLength={3} maxLength={160} value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} placeholder="e.g. Software Engineering"/></label><div className="registration-course-form-grid"><label className="form-label">Programme<select required value={courseProgramme} onChange={(event) => { setCourseProgramme(event.target.value); setCourseLevel('100 Level') }}>{dashboard!.programmeOptions.map((item) => <option key={item.name} value={item.name}>{item.name} - {item.type}{item.type === 'Professional' && item.durationValue && item.durationUnit ? ` - ${item.durationValue} ${item.durationUnit.toLowerCase()}` : ''}</option>)}</select></label>{isProfessionalCourse ? <div className="form-label"><span>Programme duration</span><div className="registration-course-duration-note">{selectedCourseProgramme?.durationValue} {selectedCourseProgramme?.durationUnit?.toLowerCase()} · no academic level</div></div> : <label className="form-label">Level<select required value={courseLevel} onChange={(event) => setCourseLevel(event.target.value)}>{dashboard!.levels.map((item) => <option key={item}>{item}</option>)}</select></label>}<label className="form-label">Academic session<input required pattern="[0-9]{4}/[0-9]{4}" value={courseSession} onChange={(event) => setCourseSession(event.target.value)} placeholder="2026/2027"/></label><label className="form-label">Semester<select value={courseSemester} onChange={(event) => setCourseSemester(event.target.value as CourseOffering['semester'])}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><div className="form-label registration-course-mode-field"><span id="new-course-mode-label">Available study modes</span><div className="registration-study-mode-options" role="group" aria-labelledby="new-course-mode-label">{(['On-site', 'Virtual'] as const).map((mode) => <label key={mode}><input type="checkbox" checked={newCourseModes.includes(mode)} onChange={() => setNewCourseModes((current) => current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode])}/><span>{mode}</span></label>)}</div></div><label className="form-label">Credit units<input type="number" required min="1" max="10" step="1" value={courseCredits} onChange={(event) => setCourseCredits(event.target.value)}/></label><label className="form-label">Seat capacity<input type="number" required min="1" max="100000" step="1" value={courseCapacity} onChange={(event) => setCourseCapacity(event.target.value)}/></label><label className="form-label">Lecturer (optional)<select value={courseLecturer} onChange={(event) => setCourseLecturer(event.target.value)}><option value="">Unassigned</option>{lecturerOptions.map((member) => <option key={member.id} value={member.name}>{member.name} · {member.role}</option>)}</select></label></div><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setCourseFormOpen(false)} disabled={saving}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Create course'}</button></div></form></div>}
  </div>
}
