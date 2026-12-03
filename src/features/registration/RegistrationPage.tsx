import { useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronRight, ClipboardList, Plus, Search, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { getApplicantSession, getAvailableApplicationProgrammes, type StudyMode } from '@/features/admissions/applicant-auth'
import { academicStructureStorageKey } from '@/features/academics/academic-structure'
import {
  academicSessions,
  courseOfferingStorageKey,
  getCourseOfferings,
  getCourseRegistrations,
  registrationStorageKey,
  saveCourseOfferings,
  saveCourseRegistrations,
  type CourseOffering,
  type CourseRegistration,
  type CourseRegistrationStatus,
} from './registration-store'
import './registration-page.css'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'

const semesters: CourseOffering['semester'][] = ['First semester', 'Second semester']
const levels = ['100 Level', '200 Level', '300 Level', '400 Level', '500 Level']
const statusOptions: CourseRegistrationStatus[] = ['Submitted', 'Approved', 'Needs changes']

function RegistrationMetric({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{note}</span></div></div>
}

function statusTone(status: CourseRegistrationStatus) {
  return status === 'Approved' ? 'success' : status === 'Submitted' ? 'pending' : 'neutral'
}

export default function RegistrationPage({ role, actorName = role }: { role: string; actorName?: string }) {
  const [registrations, setRegistrations] = useState<CourseRegistration[]>(getCourseRegistrations)
  const [offerings, setOfferings] = useState<CourseOffering[]>(getCourseOfferings)
  const [academicProgrammes, setAcademicProgrammes] = useState<string[]>(getAvailableApplicationProgrammes)
  const [session, setSession] = useState(academicSessions[0]!)
  const [semester, setSemester] = useState<CourseOffering['semester']>('First semester')
  const [programmeFilter, setProgrammeFilter] = useState('All programmes')
  const [levelFilter, setLevelFilter] = useState('All levels')
  const [search, setSearch] = useState('')
  const [selectedCourse, setSelectedCourse] = useState<CourseOffering | null>(null)
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([])
  const [selectedCourseModes, setSelectedCourseModes] = useState<Record<string, StudyMode>>({})
  const [saving, setSaving] = useState(false)
  const [courseFormOpen, setCourseFormOpen] = useState(false)
  const [courseCode, setCourseCode] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [courseProgramme, setCourseProgramme] = useState(() => getAvailableApplicationProgrammes()[0] ?? '')
  const [courseLevel, setCourseLevel] = useState(levels[0]!)
  const [courseSemester, setCourseSemester] = useState<CourseOffering['semester']>('First semester')
  const [courseCredits, setCourseCredits] = useState('3')
  const [courseCapacity, setCourseCapacity] = useState('100')
  const [courseLecturer, setCourseLecturer] = useState('')
  const [newCourseStudyModes, setNewCourseStudyModes] = useState<StudyMode[]>(['On-site', 'Virtual'])
  const dialogRef = useDialogAccessibility(Boolean(selectedCourse) || courseFormOpen, () => { setSelectedCourse(null); setCourseFormOpen(false) })
  const isStudent = role === 'Student'
  const canReview = ['Institution Administrator', 'Registrar', 'Dean', 'HOD', 'Course Adviser'].includes(role)
  const canManageCourses = role === 'Institution Administrator' || role === 'Registrar'
  const assignedProgrammes = useMemo(() => role === 'Class Tutor' ? getAssignedProgrammes(actorName) : [], [role, actorName])
  const scopedOfferings = useMemo(() => role === 'Class Tutor' ? offerings.filter((course) => assignedProgrammes.includes(course.programme)) : offerings, [role, offerings, assignedProgrammes])
  const scopedRegistrations = useMemo(() => role === 'Class Tutor' ? registrations.filter((registration) => assignedProgrammes.includes(registration.programme)) : registrations, [role, registrations, assignedProgrammes])
  const applicant = isStudent ? getApplicantSession() : null
  const student = applicant?.status === 'Accepted'
    ? { id: applicant.applicationId, name: applicant.name, programme: applicant.programme, level: '100 Level' }
    : { id: 'STU-DEMO-001', name: actorName, programme: 'Computer Science', level: '300 Level' }

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === registrationStorageKey) setRegistrations(getCourseRegistrations())
      if (event.key === courseOfferingStorageKey) setOfferings(getCourseOfferings())
      if (event.key === academicStructureStorageKey) setAcademicProgrammes(getAvailableApplicationProgrammes())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  const saveRegistrations = (next: CourseRegistration[]) => {
    setRegistrations(next)
    saveCourseRegistrations(next)
  }

  const programmeOptions = [...new Set(role === 'Class Tutor' ? assignedProgrammes : [...academicProgrammes, ...offerings.map((course) => course.programme)])]

  const filteredCourses = useMemo(() => scopedOfferings.filter((course) =>
    course.semester === semester
    && (programmeFilter === 'All programmes' || course.programme === programmeFilter)
    && (levelFilter === 'All levels' || course.level === levelFilter)
    && `${course.code} ${course.title} ${course.programme} ${course.level} ${course.lecturer}`.toLowerCase().includes(search.trim().toLowerCase()),
  ), [scopedOfferings, semester, programmeFilter, levelFilter, search])

  const sessionRegistrations = scopedRegistrations.filter((registration) => registration.academicSession === session && registration.semester === semester)
  const visibleRegistrations = sessionRegistrations.filter((registration) =>
    (programmeFilter === 'All programmes' || registration.programme === programmeFilter)
    && (levelFilter === 'All levels' || registration.level === levelFilter),
  )
  const registeredStudents = new Set(visibleRegistrations.map((registration) => registration.studentId)).size
  const awaitingReview = visibleRegistrations.filter((registration) => registration.status === 'Submitted').length
  const onSiteSelections = visibleRegistrations.filter((registration) => registration.studyMode === 'On-site').length
  const virtualSelections = visibleRegistrations.filter((registration) => registration.studyMode === 'Virtual').length
  const totalCredits = visibleRegistrations.reduce((sum, registration) => sum + (offerings.find((course) => course.id === registration.courseId)?.credits ?? 0), 0)
  const averageLoad = registeredStudents ? (visibleRegistrations.length / registeredStudents).toFixed(1) : '0.0'
  const courseAnalytics = filteredCourses.map((course) => {
    const courseRows = visibleRegistrations.filter((registration) => registration.courseId === course.id)
    const registered = courseRows.length
    return {
      course,
      registrations: registered,
      approved: courseRows.filter((registration) => registration.status === 'Approved').length,
      submitted: courseRows.filter((registration) => registration.status === 'Submitted').length,
      changes: courseRows.filter((registration) => registration.status === 'Needs changes').length,
      utilization: course.capacity ? Math.min(100, Math.round((registered / course.capacity) * 100)) : 0,
    }
  }).sort((a, b) => b.registrations - a.registrations || a.course.code.localeCompare(b.course.code))
  const topCourses = [...courseAnalytics].sort((a, b) => b.registrations - a.registrations).slice(0, 6)
  const maxCourseRegistrations = Math.max(1, ...topCourses.map((item) => item.registrations))

  const studentCourses = scopedOfferings.filter((course) => course.programme === student.programme && course.level === student.level && course.semester === semester)
  const studentRegistrations = registrations.filter((registration) => registration.studentId === student.id && registration.academicSession === session && registration.semester === semester)
  const alreadyRegistered = new Set(studentRegistrations.map((registration) => registration.courseId))
  const selectedCredits = selectedCourseIds.reduce((sum, id) => sum + (offerings.find((course) => course.id === id)?.credits ?? 0), 0)
  const selectedStudyModesComplete = selectedCourseIds.every((id) => selectedCourseModes[id] && offerings.find((course) => course.id === id)?.studyModes.includes(selectedCourseModes[id]!))

  const changeSession = (value: string) => { setSession(value); setSelectedCourseIds([]); setSelectedCourseModes({}) }
  const changeSemester = (value: string) => { setSemester(value as CourseOffering['semester']); setSelectedCourseIds([]); setSelectedCourseModes({}) }
  const toggleStudentCourse = (courseId: string) => {
    if (selectedCourseIds.includes(courseId)) {
      setSelectedCourseIds((current) => current.filter((id) => id !== courseId))
      setSelectedCourseModes((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== courseId)))
    } else setSelectedCourseIds((current) => [...current, courseId])
  }
  const toggleNewCourseStudyMode = (mode: StudyMode) => setNewCourseStudyModes((current) => current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode])

  const submitStudentRegistration = () => {
    if (!selectedCourseIds.length) { toast.error('Select at least one course'); return }
    const newCourses = selectedCourseIds.filter((id) => !alreadyRegistered.has(id))
    if (!newCourses.length) { toast.error('Those courses are already on your registration'); return }
    const missingMode = newCourses.find((id) => !selectedCourseModes[id] || !offerings.find((course) => course.id === id)?.studyModes.includes(selectedCourseModes[id]!))
    if (missingMode) { toast.error(`Choose a study mode for ${offerings.find((course) => course.id === missingMode)?.code ?? 'each selected course'}`); return }
    const latestRegistrations = getCourseRegistrations()
    const fullCourses = newCourses.filter((courseId) => {
      const course = offerings.find((item) => item.id === courseId)
      const enrolledCount = latestRegistrations.filter((item) => item.courseId === courseId && item.academicSession === session && item.semester === semester).length
      return course && enrolledCount >= course.capacity
    })
    if (fullCourses.length) { toast.error(`Seat capacity reached for ${fullCourses.map((id) => offerings.find((item) => item.id === id)?.code).join(', ')}`); return }
    if (studentRegistrations.reduce((sum, row) => sum + (offerings.find((course) => course.id === row.courseId)?.credits ?? 0), 0) + selectedCredits > 24) {
      toast.error('Your course load cannot exceed 24 credits per semester')
      return
    }
    setSaving(true)
    const submittedAt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())
    const additions = newCourses.map((courseId, index): CourseRegistration => ({
      id: `REG-${Date.now()}-${index}`,
      studentId: student.id,
      studentName: student.name,
      programme: student.programme,
      level: student.level,
      courseId,
      academicSession: session,
      semester,
      status: 'Submitted',
      studyMode: selectedCourseModes[courseId]!,
      submittedAt,
    }))
    saveRegistrations([...registrations, ...additions])
    setSelectedCourseIds([])
    setSelectedCourseModes({})
    setSaving(false)
    toast.success('Course registration submitted', { description: 'Your adviser can now review the selected courses.' })
  }

  const updateRegistrationStatus = (registrationId: string, status: CourseRegistrationStatus) => {
    saveRegistrations(registrations.map((registration) => registration.id === registrationId ? { ...registration, status } : registration))
    toast.success(role === 'Student' && status === 'Submitted' ? 'Course resubmitted for adviser review' : 'Registration status updated')
  }

  const openCourseForm = () => {
    const programmesNow = getAvailableApplicationProgrammes()
    setAcademicProgrammes(programmesNow)
    setCourseCode(''); setCourseTitle(''); setCourseProgramme(programmesNow[0] ?? '')
    setCourseLevel(levels[0]!); setCourseSemester(semester); setCourseCredits('3'); setCourseCapacity('100'); setCourseLecturer('')
    setNewCourseStudyModes(['On-site', 'Virtual'])
    setCourseFormOpen(true)
  }

  const createCourseOffering = () => {
    const normalizedCode = courseCode.trim().toUpperCase().replace(/\s+/g, ' ')
    const id = normalizedCode.replace(/[^A-Z0-9]/g, '')
    const credits = Number(courseCredits)
    const capacity = Number(courseCapacity)
    if (normalizedCode.length < 3 || courseTitle.trim().length < 3 || !courseProgramme || courseLecturer.trim().length < 2) {
      toast.error('Complete the course code, title, programme and lecturer')
      return
    }
    if (!newCourseStudyModes.length) { toast.error('Select at least one study mode for this course'); return }
    if (!Number.isInteger(credits) || credits < 1 || credits > 10 || !Number.isInteger(capacity) || capacity < 1) {
      toast.error('Enter valid credit units and a seat capacity')
      return
    }
    if (offerings.some((course) => course.code.toUpperCase() === normalizedCode || course.id === id)) {
      toast.error('A course with this code already exists')
      return
    }
    const offering: CourseOffering = {
      id,
      code: normalizedCode,
      title: courseTitle.trim(),
      programme: courseProgramme,
      level: courseLevel,
      semester: courseSemester,
      credits,
      capacity,
      lecturer: courseLecturer.trim(),
      studyModes: newCourseStudyModes,
    }
    const next = [...offerings, offering]
    setOfferings(next); saveCourseOfferings(next); setCourseFormOpen(false)
    toast.success('Course offering created', { description: `${offering.code} is now available for student registration.` })
  }

  const exportCsv = () => {
    const rows = [['Course code', 'Course title', 'Programme', 'Level', 'Student ID', 'Student', 'Study mode', 'Credits', 'Status', 'Session', 'Semester'], ...visibleRegistrations.map((registration) => {
      const course = offerings.find((item) => item.id === registration.courseId)
      return [course?.code ?? registration.courseId, course?.title ?? '', registration.programme, registration.level, registration.studentId, registration.studentName, registration.studyMode, String(course?.credits ?? ''), registration.status, registration.academicSession, registration.semester]
    })]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'course-registration.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Course registration report downloaded')
  }

  const openCourse = (course: CourseOffering) => setSelectedCourse(course)
  const selectedRoster = selectedCourse ? visibleRegistrations.filter((registration) => registration.courseId === selectedCourse.id) : []

  if (isStudent) return <div className="page registration-page student-registration-page">
    <PageHeading eyebrow="STUDENT SERVICES" title="Course registration" description={`Choose courses for ${student.programme} · ${student.level}. Your submission goes to your course adviser for review.`} />
    <section className="metric-grid registration-metrics student-registration-metrics">
      <RegistrationMetric label="Selected courses" value={String(studentRegistrations.length)} note={`${studentRegistrations.reduce((sum, row) => sum + (offerings.find((course) => course.id === row.courseId)?.credits ?? 0), 0)} credit units`} icon={<BookOpen size={17}/>} tone="blue"/>
      <RegistrationMetric label="Awaiting review" value={String(studentRegistrations.filter((row) => row.status === 'Submitted').length)} note="submitted to your adviser" icon={<ClipboardList size={17}/>} tone="amber"/>
      <RegistrationMetric label="Approved" value={String(studentRegistrations.filter((row) => row.status === 'Approved').length)} note="ready for the semester" icon={<Check size={17}/>} tone="green"/>
    </section>
    <section className="card registration-student-card"><div className="registration-section-heading"><div><h2>Available courses</h2><p>{session} · {semester} · Select up to 24 credits</p></div><div className="registration-period-controls"><select className="select-small" aria-label="Academic session" value={session} onChange={(event) => changeSession(event.target.value)}>{academicSessions.map((item) => <option key={item}>{item}</option>)}</select><select className="select-small" aria-label="Semester" value={semester} onChange={(event) => changeSemester(event.target.value)}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></div></div>
      <div className="student-course-list">{studentCourses.length ? studentCourses.map((course) => {
        const existingRegistration = studentRegistrations.find((row) => row.courseId === course.id)
        const registered = alreadyRegistered.has(course.id)
        const checked = selectedCourseIds.includes(course.id)
        const enrolledCount = registrations.filter((row) => row.courseId === course.id && row.academicSession === session && row.semester === semester).length
        const courseFull = enrolledCount >= course.capacity && !registered
        return <div className={`student-course-option ${registered ? 'registered' : ''}`} key={course.id}><label className="student-course-choice"><input type="checkbox" checked={registered || checked} disabled={registered || courseFull} onChange={() => toggleStudentCourse(course.id)}/><span className="student-course-main"><b>{course.code} · {course.title}</b><small>{course.credits} credits · {course.lecturer} · {enrolledCount}/{course.capacity} seats{existingRegistration ? ` · ${existingRegistration.studyMode}` : ''}</small></span><span className={`badge ${existingRegistration ? statusTone(existingRegistration.status) : 'neutral'}`}>{existingRegistration?.status ?? (courseFull ? 'Full' : 'Available')}</span></label>{checked && <label className="student-course-mode">Study mode<select required value={selectedCourseModes[course.id] ?? ''} onChange={(event) => setSelectedCourseModes((current) => ({ ...current, [course.id]: event.target.value as StudyMode }))}><option value="">Choose a mode</option>{course.studyModes.map((mode) => <option key={mode}>{mode}</option>)}</select></label>}{existingRegistration?.status === 'Needs changes' && <button className="button secondary small registration-resubmit" onClick={() => updateRegistrationStatus(existingRegistration.id, 'Submitted')}>Resubmit</button>}</div>
      }) : <div className="registration-empty">There are no course offerings for your programme and level in this semester yet. Contact your academic office.</div>}</div>
      <div className="registration-student-submit"><span>{selectedCourseIds.length} new courses · {selectedCredits} credits selected{selectedCourseIds.length > 0 && !selectedStudyModesComplete ? ' · Choose a study mode for each course' : ''}</span><button className="button primary" onClick={submitStudentRegistration} disabled={saving || selectedCourseIds.length === 0 || !selectedStudyModesComplete}>{saving ? 'Submitting…' : 'Submit for adviser review'} <ArrowRight size={14}/></button></div>
    </section>
  </div>

  return <div className="page registration-page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Course registration analytics" description={role === 'Class Tutor' ? `Course selections and rosters in your assigned programmes: ${assignedProgrammes.join(', ') || 'No programme assigned'}.` : 'Track student course selections, approval progress and seat demand across programmes and levels.'} actions={<div className="registration-heading-actions">{canManageCourses && <button className="button secondary" onClick={openCourseForm}><Plus size={15}/> Add course offering</button>}<button className="button secondary" onClick={exportCsv}><ArrowDownToLine size={15}/> Export registrations</button></div>} />
    <section className="registration-filter-bar card"><label>Academic session<select className="select-small" value={session} onChange={(event) => changeSession(event.target.value)}>{academicSessions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Semester<select className="select-small" value={semester} onChange={(event) => changeSemester(event.target.value)}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><label>Programme<select className="select-small" value={programmeFilter} onChange={(event) => setProgrammeFilter(event.target.value)}><option>All programmes</option>{programmeOptions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Level<select className="select-small" value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option>All levels</option>{levels.map((item) => <option key={item}>{item}</option>)}</select></label></section>
    <section className="metric-grid registration-metrics">
      <RegistrationMetric label="Course registrations" value={String(visibleRegistrations.length)} note={`${session} · ${semester.toLowerCase()}`} icon={<ClipboardList size={17}/>} tone="blue"/>
      <RegistrationMetric label="Students registered" value={String(registeredStudents)} note={`${averageLoad} courses per student`} icon={<Users size={17}/>} tone="green"/>
      <RegistrationMetric label="Awaiting adviser review" value={String(awaitingReview)} note="submitted course selections" icon={<Check size={17}/>} tone="amber"/>
      <RegistrationMetric label="Credit units selected" value={String(totalCredits)} note="across filtered registrations" icon={<BookOpen size={17}/>} tone="purple"/>
    </section>
    <div className="registration-analytics-grid"><section className="card registration-chart-card"><div className="registration-section-heading"><div><h2>Enrollment by course</h2><p>Courses with the most student selections in this view</p></div></div>{topCourses.length ? <div className="course-enrollment-chart">{topCourses.map((item) => <button className="course-enrollment-bar-row" key={item.course.id} onClick={() => openCourse(item.course)}><span><b>{item.course.code}</b><small>{item.course.title}</small></span><i><em style={{ width: `${item.registrations / maxCourseRegistrations * 100}%` }}/></i><strong>{item.registrations}</strong></button>)}</div> : <div className="registration-empty">No course selections match these filters.</div>}</section>
      <section className="card registration-status-card"><div className="registration-section-heading"><div><h2>Review and study mode</h2><p>Course selection breakdown</p></div></div><div className="registration-status-list"><div><span className="registration-status-dot approved"/><span>Approved</span><b>{visibleRegistrations.filter((row) => row.status === 'Approved').length}</b></div><div><span className="registration-status-dot submitted"/><span>Submitted</span><b>{visibleRegistrations.filter((row) => row.status === 'Submitted').length}</b></div><div><span className="registration-status-dot changes"/><span>Needs changes</span><b>{visibleRegistrations.filter((row) => row.status === 'Needs changes').length}</b></div><div><span className="registration-status-dot onsite"/><span>On-site selections</span><b>{onSiteSelections}</b></div><div><span className="registration-status-dot virtual"/><span>Virtual selections</span><b>{virtualSelections}</b></div></div><div className="registration-status-note">{courseAnalytics.filter((item) => item.utilization >= 85).length} courses are at 85% or more of their seat capacity.</div></section></div>
    <section className="card registration-courses-card"><div className="registration-section-heading"><div><h2>Course enrollment</h2><p>Compare enrolled students, study mode, review status and capacity for each course.</p></div></div><div className="directory-controls"><label className="searchbox directory-search"><Search size={15}/><input aria-label="Search courses" placeholder="Search course, programme or lecturer" value={search} onChange={(event) => setSearch(event.target.value)}/></label></div><div className="table-scroll"><table><thead><tr><th>COURSE</th><th>PROGRAMME / LEVEL</th><th>LECTURER</th><th>AVAILABLE MODES</th><th>STUDENTS</th><th>REVIEW STATUS</th><th>SEAT CAPACITY</th><th></th></tr></thead><tbody>{courseAnalytics.map((item) => <tr key={item.course.id}><td><b>{item.course.code} · {item.course.title}</b><small>{item.course.credits} credit units</small></td><td>{item.course.programme}<small>{item.course.level}</small></td><td>{item.course.lecturer}</td><td>{item.course.studyModes.join(' / ')}</td><td><b>{item.registrations}</b><small>{item.approved} approved · {item.submitted} submitted</small></td><td><div className="registration-mini-status"><span>{item.approved} approved</span><span>{item.submitted} pending</span>{item.changes > 0 && <span>{item.changes} changes</span>}</div></td><td><div className="registration-capacity"><span>{item.registrations} / {item.course.capacity} seats</span><i><em style={{ width: `${item.utilization}%` }}/></i></div></td><td><button className="button secondary small" onClick={() => openCourse(item.course)}>View students <ChevronRight size={13}/></button></td></tr>)}</tbody></table>{courseAnalytics.length === 0 && <div className="registration-empty">No courses match these filters.</div>}</div></section>
    {selectedCourse && <div className="modal-backdrop" onClick={() => setSelectedCourse(null)}><section ref={dialogRef} className="modal registration-roster-dialog" role="dialog" aria-modal="true" aria-labelledby="registration-roster-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="registration-roster-title">{selectedCourse.code} · enrolled students</h2><p>{selectedCourse.title} · {selectedCourse.programme} · {selectedCourse.level}</p></div><button className="icon-button" aria-label="Close course roster" onClick={() => setSelectedCourse(null)}><X size={18}/></button></div><div className="registration-roster-summary"><span><b>{selectedRoster.length}</b> student selections</span><span><b>{selectedCourse.credits}</b> credit units</span><span><b>{selectedCourse.capacity}</b> seat capacity</span></div><div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PROGRAMME / LEVEL</th><th>SUBMITTED</th><th>STUDY MODE</th><th>STATUS</th></tr></thead><tbody>{selectedRoster.map((registration) => <tr key={registration.id}><td><b>{registration.studentName}</b><small>{registration.studentId}</small></td><td>{registration.programme}<small>{registration.level}</small></td><td>{registration.submittedAt}</td><td>{registration.studyMode}</td><td>{canReview ? <select className="select-small" aria-label={`Update ${registration.studentName} status`} value={registration.status} onChange={(event) => updateRegistrationStatus(registration.id, event.target.value as CourseRegistrationStatus)}>{statusOptions.map((item) => <option key={item}>{item}</option>)}</select> : <span className={`badge ${statusTone(registration.status)}`}>{registration.status}</span>}</td></tr>)}</tbody></table>{selectedRoster.length === 0 && <div className="registration-empty">No students have selected this course for the chosen session and semester.</div>}</div></section></div>}
    {courseFormOpen && <div className="modal-backdrop" onClick={() => setCourseFormOpen(false)}><section ref={dialogRef} className="modal registration-course-dialog" role="dialog" aria-modal="true" aria-labelledby="registration-course-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="registration-course-title">Add course offering</h2><p>Define the course, student group and seat capacity for registration.</p></div><button className="icon-button" aria-label="Close course form" onClick={() => setCourseFormOpen(false)}><X size={18}/></button></div><label className="form-label">Course code<input autoFocus value={courseCode} onChange={(event) => setCourseCode(event.target.value)} placeholder="e.g. CSC 401"/></label><label className="form-label">Course title<input value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} placeholder="e.g. Software Engineering"/></label><div className="registration-course-form-grid"><label className="form-label">Programme<select value={courseProgramme} onChange={(event) => setCourseProgramme(event.target.value)}>{programmeOptions.map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Level<select value={courseLevel} onChange={(event) => setCourseLevel(event.target.value)}>{levels.map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Semester<select value={courseSemester} onChange={(event) => setCourseSemester(event.target.value as CourseOffering['semester'])}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><div className="form-label registration-course-mode-field"><span id="new-course-mode-label">Available study modes</span><div className="registration-study-mode-options" role="group" aria-labelledby="new-course-mode-label">{(['On-site', 'Virtual'] as const).map((mode) => <label key={mode}><input type="checkbox" checked={newCourseStudyModes.includes(mode)} onChange={() => toggleNewCourseStudyMode(mode)}/><span>{mode}</span></label>)}</div></div><label className="form-label">Credit units<input type="number" min="1" max="10" step="1" value={courseCredits} onChange={(event) => setCourseCredits(event.target.value)}/></label><label className="form-label">Seat capacity<input type="number" min="1" step="1" value={courseCapacity} onChange={(event) => setCourseCapacity(event.target.value)}/></label><label className="form-label">Lecturer<input value={courseLecturer} onChange={(event) => setCourseLecturer(event.target.value)} placeholder="Lecturer name"/></label></div><div className="modal-actions"><button className="button secondary" onClick={() => setCourseFormOpen(false)}>Cancel</button><button className="button primary" onClick={createCourseOffering}>Create course</button></div></section></div>}
  </div>
}
