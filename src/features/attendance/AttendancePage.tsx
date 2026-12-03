import { useEffect, useState } from 'react'
import { CalendarDays, Check, CheckCheck, Clock3, MapPin, Plus, Users, X, Download, LocateFixed } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import type { Role } from '@/types'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { students as demoStudents } from '@/mocks/data'
import { academicSessions, getCourseOfferings, getCourseRegistrations } from '@/features/registration/registration-store'
import type { CourseOffering } from '@/features/registration/registration-store'
import { attendanceStorageKey, closeAttendanceSession, distanceMeters, getAttendanceSessions, getEligibleStudents, institutionClassTime, saveAttendanceSessions, type AttendanceMark, type AttendanceStatus, type ClassSession, type ClassStatus } from './attendance-store'
import './attendance.css'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import { getGradingSchemes, gradingSchemesStorageKey, type GradingScheme } from '@/features/grading/grading-store'

const semesters: CourseOffering['semester'][] = ['First semester', 'Second semester']
const statusOptions: AttendanceStatus[] = ['Present', 'Late', 'Absent']
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const canManageAll = (role: Role) => ['Institution Administrator', 'Registrar'].includes(role)

export default function AttendancePage({ role, actorName }: { role: Role; actorName: string }) {
  const [sessions, setSessions] = useState(getAttendanceSessions)
  const [offerings, setOfferings] = useState(getCourseOfferings)
  const [registrations, setRegistrations] = useState(getCourseRegistrations)
  const [selected, setSelected] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [courseId, setCourseId] = useState('')
  const [academicSession, setAcademicSession] = useState(academicSessions[0] ?? '2026/2027')
  const [semester, setSemester] = useState<CourseOffering['semester']>('First semester')
  const [date, setDate] = useState(today)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [location, setLocation] = useState('')
  const [sessionLead, setSessionLead] = useState('')
  const [studyMode, setStudyMode] = useState<'On-site' | 'Virtual'>('On-site')
  const [useGeofence, setUseGeofence] = useState(false)
  const [fenceLatitude, setFenceLatitude] = useState('')
  const [fenceLongitude, setFenceLongitude] = useState('')
  const [fenceRadius, setFenceRadius] = useState('100')
  const [gradingSchemes, setGradingSchemes] = useState<GradingScheme[]>(getGradingSchemes)
  const [programmeFilter, setProgrammeFilter] = useState('All programmes')
  const [currentTime, setCurrentTime] = useState(Date.now)
  const applicant = getApplicantSession()
  const applicantName = applicant?.name ?? actorName
  const matchingStudent = demoStudents.find((student) => student.name.trim().toLowerCase() === applicantName.trim().toLowerCase())
  const matchingStudentRegistration = role === 'Student' ? registrations.find((row) => row.studentId === applicant?.applicationId) ?? registrations.find((row) => row.studentName.trim().toLowerCase() === applicantName.trim().toLowerCase()) : undefined
  const studentId = role === 'Student' ? matchingStudentRegistration?.studentId ?? applicant?.applicationId ?? matchingStudent?.id ?? '' : ''
  const studentName = role === 'Student' ? matchingStudentRegistration?.studentName ?? applicantName : ''
  const assignedProgrammes = role === 'Class Tutor' ? getAssignedProgrammes(actorName) : []
  const scoped = sessions.filter((item) => {
    if (canManageAll(role) || role === 'Student') return true
    const course = offerings.find((offering) => offering.id === item.courseId)
    if (role === 'Class Tutor') return assignedProgrammes.includes(course?.programme ?? '')
    if (role === 'Lecturer') return item.tutorName.trim().toLowerCase() === actorName.trim().toLowerCase()
    return item.tutorName === actorName
  })
  const visibleForProgramme = canManageAll(role) && programmeFilter !== 'All programmes' ? scoped.filter((item) => offerings.find((course) => course.id === item.courseId)?.programme === programmeFilter) : scoped
  const visible = role === 'Student' ? visibleForProgramme.filter((item) => item.status !== 'Pending approval' && getEligibleStudents(item).some((student) => student.studentId === studentId)) : visibleForProgramme
  const selectedSession = visible.find((item) => item.id === selected) ?? visible[0]
  const roster = selectedSession ? getEligibleStudents(selectedSession) : []
  const ownMark = selectedSession?.marks.find((mark) => mark.studentId === studentId)
  const selectedCourse = selectedSession ? offerings.find((item) => item.id === selectedSession.courseId) : undefined
  const classHasStarted = !!selectedSession && currentTime >= institutionClassTime(selectedSession.date, selectedSession.startTime)
  const classHasEnded = !!selectedSession && currentTime >= institutionClassTime(selectedSession.date, selectedSession.endTime)
  const canManageSession = !!selectedSession && (canManageAll(role) || (role === 'Class Tutor' ? assignedProgrammes.includes(selectedCourse?.programme ?? '') && selectedSession.tutorName.trim().toLowerCase() === actorName.trim().toLowerCase() : role === 'Lecturer' ? selectedSession.tutorName.trim().toLowerCase() === actorName.trim().toLowerCase() : selectedSession.tutorName === actorName)) && role !== 'Student'
  const counts = visible.flatMap((item) => item.marks)
  const present = counts.filter((mark) => mark.status === 'Present').length
  const late = counts.filter((mark) => mark.status === 'Late').length
  const studentCompletedClasses = role === 'Student' ? visible.filter((item) => item.status === 'Closed') : []
  const studentAttendedClasses = studentCompletedClasses.filter((item) => item.marks.some((mark) => mark.studentId === studentId && (mark.status === 'Present' || mark.status === 'Late'))).length
  const completedSessions = visible.filter((item) => item.status === 'Closed')
  const attendanceOpportunities = role === 'Student' ? studentCompletedClasses.length : completedSessions.reduce((total, item) => total + getEligibleStudents(item).length, 0)
  const attendedOpportunities = role === 'Student' ? studentAttendedClasses : completedSessions.reduce((total, item) => total + getEligibleStudents(item).filter((student) => item.marks.some((mark) => mark.studentId === student.studentId && (mark.status === 'Present' || mark.status === 'Late'))).length, 0)
  const stats = { classes: visible.length, open: visible.filter((item) => item.status === 'Open').length, checked: counts.length, present, late, rate: attendanceOpportunities ? Math.round(attendedOpportunities * 100 / attendanceOpportunities) : 0 }
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === attendanceStorageKey || event.key === null) setSessions(getAttendanceSessions())
      if (event.key === null || event.key === 'cesmas.course-offerings.v1') setOfferings(getCourseOfferings())
      if (event.key === null || event.key === 'cesmas.course-registrations.v1') setRegistrations(getCourseRegistrations())
      if (event.key === gradingSchemesStorageKey || event.key === null) setGradingSchemes(getGradingSchemes())
    }
    window.addEventListener('storage', refresh)
    const closeExpiredRegisters = () => {
      const now = Date.now()
      const latest = getAttendanceSessions()
      let changed = false
      const next = latest.map((item) => {
        if (item.status !== 'Open' || now < institutionClassTime(item.date, item.endTime)) return item
        changed = true
        return closeAttendanceSession(item, new Date(now).toISOString())
      })
      if (changed) { saveAttendanceSessions(next); setSessions(next) }
    }
    closeExpiredRegisters()
    const timer = window.setInterval(() => { setCurrentTime(Date.now()); closeExpiredRegisters() }, 15000)
    return () => { window.removeEventListener('storage', refresh); window.clearInterval(timer) }
  }, [])
  const update = (next: ClassSession[]) => { setSessions(next); saveAttendanceSessions(next) }
  const addSession = (event: React.FormEvent) => {
    event.preventDefault()
    const course = offerings.find((item) => item.id === courseId)
    if (!course || !course.studyModes.includes(studyMode) || !date || endTime <= startTime || institutionClassTime(date, endTime) <= Date.now()) { toast.error('Choose a valid course, delivery mode and a future class time.'); return }
    const latitude = Number(fenceLatitude), longitude = Number(fenceLongitude), radiusMeters = Number(fenceRadius)
    if (useGeofence && (studyMode !== 'On-site' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 || !Number.isFinite(radiusMeters) || radiusMeters < 10 || radiusMeters > 5000)) { toast.error('Enter valid on-site geofence coordinates and a radius between 10 m and 5 km.'); return }
    const responsibleTutor = canManageAll(role) ? sessionLead.trim() || course.lecturer : actorName
    const session: ClassSession = { id: `CLS-${Date.now()}`, courseId: course.id, courseCode: course.code, courseTitle: course.title, academicSession, semester, date, startTime, endTime, location: location.trim() || (studyMode === 'Virtual' ? 'Online class' : 'Classroom to be confirmed'), studyMode, tutorName: responsibleTutor, status: canManageAll(role) ? 'Scheduled' : 'Pending approval', marks: [], createdAt: new Date().toISOString(), ...(useGeofence ? { geoFence: { latitude, longitude, radiusMeters } } : {}) }
    update([session, ...sessions]); setSelected(session.id); setCreating(false); setCourseId(''); toast.success(canManageAll(role) ? 'Class session scheduled' : 'Class session sent for admin approval', { description: canManageAll(role) ? 'Students can see the session schedule.' : 'Students will see it after an administrator approves it.' })
  }
  const changeStatus = (nextStatus: ClassStatus) => {
    if (!selectedSession || !canManageSession) return
    if (nextStatus === 'Open' && Date.now() < institutionClassTime(selectedSession.date, selectedSession.startTime)) { toast.error('Attendance can be opened when the scheduled class starts.'); return }
    if (nextStatus === 'Open' && Date.now() >= institutionClassTime(selectedSession.date, selectedSession.endTime)) { toast.error('This class has ended. Its attendance register cannot be opened.'); return }
    update(sessions.map((item) => item.id !== selectedSession.id ? item : nextStatus === 'Closed' ? closeAttendanceSession(item) : { ...item, status: nextStatus }))
    toast.success(nextStatus === 'Open' ? 'Attendance is open for students' : nextStatus === 'Closed' ? 'Attendance register closed' : 'Class rescheduled')
  }
  const approveSession = () => {
    if (!canManageAll(role) || !selectedSession || selectedSession.status !== 'Pending approval') return
    update(sessions.map((item) => item.id === selectedSession.id ? { ...item, status: 'Scheduled' } : item))
    toast.success('Class approved', { description: 'The cohort can now see the class schedule. Its register opens at the scheduled start time.' })
  }
  const mark = (targetId: string, targetName: string, status: AttendanceStatus, by: AttendanceMark['markedBy']) => {
    if (!selectedSession || selectedSession.status !== 'Open') return
    if (Date.now() >= institutionClassTime(selectedSession.date, selectedSession.endTime)) { toast.error('The class has ended and attendance is closed.'); return }
    if (by === 'Student' && (role !== 'Student' || targetId !== studentId || status !== 'Present')) { toast.error('Students can only mark their own attendance as present.'); return }
    if (by === 'Tutor' && !canManageSession) { toast.error('You are not assigned to manage this class register.'); return }
    const eligible = roster.some((item) => item.studentId === targetId)
    if (!eligible) { toast.error('Only students approved for this course and study mode can be marked.'); return }
    update(sessions.map((item) => {
      if (item.id !== selectedSession.id) return item
      const entry: AttendanceMark = { studentId: targetId, studentName: targetName, status, markedBy: by, markedAt: new Date().toISOString() }
      return { ...item, marks: [...item.marks.filter((existing) => existing.studentId !== targetId), entry] }
    }))
    toast.success(by === 'Student' ? 'Your attendance has been recorded' : `${targetName} marked ${status.toLowerCase()}`)
  }
  const courseOptions = offerings.filter((course) => (role !== 'Class Tutor' || assignedProgrammes.includes(course.programme)) && (role !== 'Lecturer' || course.lecturer.trim().toLowerCase() === actorName.trim().toLowerCase()))
  const offeringsForSemester = courseOptions.filter((item) => item.semester === semester)
  const activeOffering = offerings.find((item) => item.id === courseId)
  const canSchedule = canManageAll(role) || role === 'Class Tutor' || role === 'Lecturer'
  const attendanceWeightFor = (session: string | undefined, programmeName: string) => {
    const activeSchemes = gradingSchemes.filter((item) => item.active && item.academicSession === session)
    const scheme = activeSchemes.find((item) => item.programme === programmeName) ?? activeSchemes.find((item) => item.programme === 'All programmes')
    return scheme?.criteria.find((item) => item.category === 'attendance')?.weight ?? 0
  }
  const courseReports = role === 'Student'
    ? [...new Map(registrations.filter((row) => row.status === 'Approved' && row.studentId === studentId).map((row) => [`${row.courseId}:${row.academicSession}:${row.semester}:${row.studyMode}`, row])).values()].map((registration) => {
      const course = offerings.find((item) => item.id === registration.courseId)
      const matching = sessions.filter((item) => item.courseId === registration.courseId && item.academicSession === registration.academicSession && item.semester === registration.semester && item.studyMode === registration.studyMode && item.status === 'Closed')
      const attended = matching.filter((item) => item.marks.find((mark) => mark.studentId === studentId && (mark.status === 'Present' || mark.status === 'Late'))).length
      const rate = matching.length ? Math.round(attended * 100 / matching.length) : 0
      const weight = attendanceWeightFor(registration.academicSession, registration.programme)
      return { id: `${registration.courseId}:${registration.academicSession}:${registration.semester}:${registration.studyMode}`, title: `${course?.code ?? registration.courseId} · ${course?.title ?? ''} (${registration.academicSession})`, programme: registration.programme, session: registration.academicSession, classes: matching.length, attended, rate, weight, score: rate * weight / 100 }
    })
    : [...new Map(visible.flatMap((item) => getEligibleStudents(item).map((student) => [`${item.courseId}:${item.academicSession}:${item.semester}:${item.studyMode}:${student.studentId}`, { ...student, courseId: item.courseId, academicSession: item.academicSession, semester: item.semester, studyMode: item.studyMode }]))).values()].map((student) => {
      const studentSessions = visible.filter((item) => item.courseId === student.courseId && item.academicSession === student.academicSession && item.semester === student.semester && item.studyMode === student.studyMode && item.status === 'Closed' && getEligibleStudents(item).some((eligible) => eligible.studentId === student.studentId))
      const attended = studentSessions.filter((item) => item.marks.find((mark) => mark.studentId === student.studentId && (mark.status === 'Present' || mark.status === 'Late'))).length
      const rate = studentSessions.length ? Math.round(attended * 100 / studentSessions.length) : 0
      const course = offerings.find((item) => item.id === student.courseId)
      const programme = registrations.find((row) => row.studentId === student.studentId && row.courseId === student.courseId && row.academicSession === student.academicSession && row.semester === student.semester)?.programme ?? course?.programme ?? ''
      const weight = attendanceWeightFor(student.academicSession, programme)
      return { id: `${student.courseId}:${student.academicSession}:${student.semester}:${student.studyMode}:${student.studentId}`, title: `${course?.code ?? student.courseId} · ${student.studentName} (${student.academicSession})`, programme, session: student.academicSession, classes: studentSessions.length, attended, rate, weight, score: rate * weight / 100 }
    })
  const selfCheckIn = () => {
    if (!selectedSession) return
    if (!selectedSession.geoFence) { mark(studentId, studentName, 'Present', 'Student'); return }
    if (!navigator.geolocation) { toast.error('This device does not support location check-in.'); return }
    navigator.geolocation.getCurrentPosition((position) => {
      const distance = distanceMeters(position.coords, selectedSession.geoFence!)
      if (distance > selectedSession.geoFence!.radiusMeters) { toast.error(`You are outside the class attendance area (${Math.round(distance)} m away).`); return }
      mark(studentId, studentName, 'Present', 'Student')
    }, () => toast.error('Location is required for this class check-in. Allow location access and try again.'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 })
  }
  return <div className="page attendance-page">
    <div className="page-heading"><div><div className="eyebrow">TEACHING & LEARNING</div><h1>Class attendance</h1><p>{role === 'Student' ? 'View your eligible class sessions and check in while attendance is open.' : 'Manage programme attendance, class registers, student records and grading reports.'}</p></div>{canSchedule && <button className="button primary" onClick={() => setCreating(true)}><Plus size={16}/> Schedule class</button>}</div>
    <div className="attendance-metrics"><div className="card"><span>Class sessions</span><b>{stats.classes}</b><small>In your attendance workspace</small></div><div className="card"><span>Open registers</span><b>{stats.open}</b><small>Students can check in now</small></div><div className="card"><span>Attendance entries</span><b>{stats.checked}</b><small>{stats.present} present · {stats.late} late · {stats.checked - stats.present - stats.late} absent</small></div><div className="card"><span>Attendance rate</span><b>{stats.rate}%</b><small>Across closed classes and eligible students</small></div></div>
    {canManageAll(role) && <div className="attendance-report-filter"><label>Programme<select className="select-small" value={programmeFilter} onChange={(event) => setProgrammeFilter(event.target.value)}><option>All programmes</option>{[...new Set(offerings.map((course) => course.programme))].sort().map((programme) => <option key={programme}>{programme}</option>)}</select></label></div>}
    {role === 'Institution Administrator' && <section className="card attendance-grading-settings"><div><b>Attendance uses your grading scheme</b><small>The attendance contribution is taken from the active grading scheme for each course programme and session.</small></div><Link className="button secondary small" to="/grading">Manage grading system</Link></section>}
    <section className="card attendance-report"><div className="card-head"><div><h2>{role === 'Student' ? 'My attendance by course' : 'Class attendance report'}</h2><p>{role === 'Student' ? 'Closed classes count toward your attendance percentage and grade contribution.' : 'Compare classes held, classes attended and attendance score for every enrolled student.'}</p></div><button className="button secondary small" onClick={() => { const rows = [['Course / student', 'Programme', 'Classes held', 'Classes attended', 'Attendance rate', 'Grading weight', 'Weighted attendance score'], ...courseReports.map((row) => [row.title, row.programme, String(row.classes), String(row.attended), `${row.rate}%`, `${row.weight}%`, row.weight ? `${row.score.toFixed(1)} / ${row.weight}` : 'Not included'])]; const csv = rows.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'attendance-report.csv'; link.click(); URL.revokeObjectURL(url); toast.success('Attendance report downloaded') }}><Download size={14}/> Export report</button></div><div className="table-scroll"><table><thead><tr><th>COURSE / STUDENT</th><th>PROGRAMME</th><th>CLASSES HELD</th><th>CLASSES ATTENDED</th><th>ATTENDANCE</th><th>GRADING WEIGHT</th><th>ATTENDANCE SCORE</th></tr></thead><tbody>{courseReports.map((row) => <tr key={row.id}><td><b>{row.title}</b></td><td>{row.programme}</td><td>{row.classes}</td><td>{row.attended}</td><td><span className={`badge ${row.rate >= 75 ? 'success' : row.rate ? 'pending' : 'neutral'}`}>{row.rate}%</span></td><td>{row.weight ? `${row.weight}%` : 'Not included'}</td><td>{row.weight ? `${row.score.toFixed(1)} / ${row.weight}` : '—'}</td></tr>)}</tbody></table>{courseReports.length === 0 && <div className="attendance-empty compact"><CheckCheck size={22}/><b>{role === 'Student' ? 'No approved course attendance yet' : 'No closed class registers yet'}</b><p>{role === 'Student' ? 'Your course attendance will appear once you are enrolled and classes have closed.' : 'Closed class registers will appear here with student attendance scores.'}</p></div>}</div></section>
    <div className="attendance-workspace"><section className="card attendance-sessions"><div className="card-head"><div><h2>{role === 'Student' ? 'Your class sessions' : 'Scheduled classes'}</h2><p>{role === 'Class Tutor' ? 'Sessions you scheduled and control' : 'Select a session to view its attendance register'}</p></div></div>{visible.length ? <div className="attendance-session-list">{visible.map((item) => { const marked = item.marks.length; const enrolled = getEligibleStudents(item).length; return <button key={item.id} className={`attendance-session ${selectedSession?.id === item.id ? 'selected' : ''}`} onClick={() => setSelected(item.id)}><div className="session-date"><b>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { day: '2-digit' })}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short' })}</small></div><span className="session-summary"><b>{item.courseCode} · {item.courseTitle}</b><small>{item.startTime}–{item.endTime} · {item.studyMode} · {marked}/{enrolled} checked in · {item.tutorName}</small></span><span className={`badge ${item.status === 'Open' ? 'success' : item.status === 'Closed' ? 'neutral' : 'pending'}`}>{item.status}</span></button> })}</div> : <div className="attendance-empty"><CalendarDays size={26}/><b>{role === 'Student' ? 'No eligible class sessions' : 'No classes scheduled yet'}</b><p>{role === 'Student' ? 'Approved course registrations will appear here when a tutor schedules a matching session.' : 'Schedule a class to create an attendance register for an enrolled cohort.'}</p></div>}</section>
      <section className="card attendance-register">{selectedSession ? <><div className="card-head register-head"><div><div className="eyebrow">{selectedSession.academicSession} · {selectedSession.semester}</div><h2>{selectedSession.courseCode} · {selectedSession.courseTitle}</h2><p><CalendarDays size={14}/> {new Date(`${selectedSession.date}T12:00:00`).toLocaleDateString()} · {selectedSession.startTime}–{selectedSession.endTime} <span>·</span> <MapPin size={14}/> {selectedSession.location} <span>·</span> {selectedSession.studyMode} <span>·</span> Lead: {selectedSession.tutorName}</p></div><span className={`badge ${selectedSession.status === 'Open' ? 'success' : selectedSession.status === 'Closed' ? 'neutral' : 'pending'}`}>{selectedSession.status}</span></div>
        {selectedSession.status === 'Pending approval' && !canManageAll(role) && <div className="attendance-grading-settings"><div><b>Awaiting administrator approval</b><small>Students will see this class session after it has been approved.</small></div></div>}
        <div className="register-controls">{canManageSession && <>{selectedSession.status === 'Pending approval' && <button className="button primary" onClick={approveSession}><Check size={15}/> Approve & notify students</button>}{selectedSession.status === 'Scheduled' && <button className="button primary" disabled={!classHasStarted || classHasEnded} title={classHasEnded ? 'This class has ended' : classHasStarted ? 'Open attendance for this class' : 'Attendance opens at the scheduled class start'} onClick={() => changeStatus('Open')}><Check size={15}/> Open attendance</button>}{selectedSession.status === 'Open' && <button className="button secondary" onClick={() => changeStatus('Closed')}><X size={15}/> Close register</button>}{selectedSession.status === 'Closed' && <button className="button secondary" disabled={classHasEnded} title={classHasEnded ? 'This class has ended' : 'Reopen attendance before the scheduled class end'} onClick={() => changeStatus('Open')}><Check size={15}/> Reopen attendance</button>}</>}{role === 'Student' && <div className="student-checkin">{selectedSession.status !== 'Open' ? <span><Clock3 size={15}/> Check-in is {selectedSession.status.toLowerCase()}</span> : ownMark && ownMark.markedBy !== 'System' ? <span><CheckCheck size={15}/> You are marked {ownMark.status.toLowerCase()}</span> : <button className="button primary" disabled={classHasEnded} onClick={selfCheckIn}><Check size={15}/> {selectedSession.geoFence ? 'Verify location & check in' : 'Mark me present'}</button>}</div>}</div>
        {selectedSession.geoFence && <div className="geofence-notice"><LocateFixed size={15}/> Geofenced check-in enabled · within {selectedSession.geoFence.radiusMeters} m of the class location</div>}
        {canManageSession && <div className="register-summary"><span><Users size={15}/>{roster.length} approved students</span><span><CheckCheck size={15}/>{selectedSession.marks.length} marked</span><span><Clock3 size={15}/>{Math.max(0, roster.length - selectedSession.marks.length)} not marked</span></div>}
        {role === 'Student' ? <div className="student-attendance-card"><div className="module-icon"><CheckCheck size={19}/></div><div><b>{ownMark ? `Attendance: ${ownMark.status}` : 'Your attendance'}</b><p>{ownMark ? `Recorded by ${ownMark.markedBy.toLowerCase()} at ${new Date(ownMark.markedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : selectedSession.status === 'Open' ? 'Tap “Mark me present” to record your attendance for this class.' : 'Your check-in will be available when the tutor opens the register.'}</p></div></div> : <div className="attendance-roster"><div className="roster-heading"><h3>Enrolled student register</h3><span>{roster.length} students</span></div>{roster.length ? roster.map((student) => { const entry = selectedSession.marks.find((item) => item.studentId === student.studentId); return <div className="roster-row" key={student.studentId}><div className="roster-avatar">{student.studentName.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')}</div><span className="roster-person"><b>{student.studentName}</b><small>{student.studentId}</small></span>{entry ? <span className={`badge ${entry.status === 'Present' ? 'success' : entry.status === 'Late' ? 'pending' : 'neutral'}`}>{entry.status}</span> : <span className="unmarked">Not marked</span>}{canManageSession && selectedSession.status === 'Open' && <div className="mark-actions">{statusOptions.map((status) => <button key={status} className={`mark-button ${status.toLowerCase()} ${entry?.status === status ? 'active' : ''}`} title={`Mark ${student.studentName} ${status.toLowerCase()}`} onClick={() => mark(student.studentId, student.studentName, status, 'Tutor')}>{status === 'Present' ? <Check size={14}/> : status === 'Late' ? <Clock3 size={14}/> : <X size={14}/>}</button>)}</div>}</div> }) : <div className="attendance-empty compact"><Users size={23}/><b>No approved enrolments</b><p>Students appear after their course registrations are approved for this session and delivery mode.</p></div>}</div>}
      </> : <div className="attendance-empty"><CheckCheck size={27}/><b>Select a class to view its register</b><p>Attendance records are grouped by class, session, semester, and delivery mode.</p></div>}</section></div>
    {creating && <div className="attendance-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreating(false) }}><form className="card attendance-modal" onSubmit={addSession}><div className="card-head"><div><h2>Schedule class</h2><p>Create an attendance register for an enrolled cohort.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setCreating(false)}><X size={18}/></button></div><label>Course<select required value={courseId} onChange={(event) => { const nextId = event.target.value; setCourseId(nextId); const nextCourse = offerings.find((item) => item.id === nextId); if (nextCourse?.studyModes.length) setStudyMode(nextCourse.studyModes[0] as 'On-site' | 'Virtual'); if (canManageAll(role)) setSessionLead(nextCourse?.lecturer ?? '') }}><option value="">Choose a course</option>{offeringsForSemester.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title} · {course.programme}</option>)}</select></label>{canManageAll(role) && <label>Responsible tutor / lecturer<input required value={sessionLead} onChange={(event) => setSessionLead(event.target.value)} placeholder="Assigned class instructor"/></label>}<div className="attendance-form-grid"><label>Academic session<select value={academicSession} onChange={(event) => setAcademicSession(event.target.value)}>{academicSessions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Semester<select value={semester} onChange={(event) => { const value = event.target.value as CourseOffering['semester']; setSemester(value); const first = courseOptions.find((item) => item.semester === value); setCourseId(first?.id ?? ''); if (canManageAll(role)) setSessionLead(first?.lecturer ?? '') }}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><label>Class date<input type="date" required min={today()} value={date} onChange={(event) => setDate(event.target.value)}/></label><label>Delivery mode<select value={studyMode} onChange={(event) => { const mode = event.target.value as 'On-site' | 'Virtual'; setStudyMode(mode); if (mode === 'Virtual') setUseGeofence(false) }} disabled={!activeOffering}>{(activeOffering?.studyModes ?? ['On-site', 'Virtual']).map((mode) => <option key={mode}>{mode}</option>)}</select></label><label>Starts<input type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)}/></label><label>Ends<input type="time" required value={endTime} onChange={(event) => setEndTime(event.target.value)}/></label></div><label>{studyMode === 'Virtual' ? 'Meeting link or room' : 'Classroom'}<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder={studyMode === 'Virtual' ? 'Paste meeting link' : 'e.g. Science Block, Room 204'}/></label>{studyMode === 'On-site' && <div className="attendance-geofence-config"><label className="attendance-geofence-toggle"><input type="checkbox" checked={useGeofence} onChange={(event) => setUseGeofence(event.target.checked)}/><span><b>Require geofenced check-in</b><small>Students must be within the configured radius to self-mark present.</small></span></label>{useGeofence && <div className="attendance-form-grid"><label>Venue latitude<input type="number" step="any" min="-90" max="90" required value={fenceLatitude} onChange={(event) => setFenceLatitude(event.target.value)} placeholder="e.g. 6.5244"/></label><label>Venue longitude<input type="number" step="any" min="-180" max="180" required value={fenceLongitude} onChange={(event) => setFenceLongitude(event.target.value)} placeholder="e.g. 3.3792"/></label><label>Allowed radius (metres)<input type="number" min="10" max="5000" required value={fenceRadius} onChange={(event) => setFenceRadius(event.target.value)}/></label></div>}</div>}<div className="attendance-modal-foot"><span>{registrations.filter((row) => row.status === 'Approved' && row.courseId === courseId && row.academicSession === academicSession && row.semester === semester && row.studyMode === studyMode).length} approved enrolments</span><button type="button" className="button secondary" onClick={() => setCreating(false)}>Cancel</button><button type="submit" className="button primary"><Plus size={15}/> Schedule class</button></div></form></div>}
  </div>
}
