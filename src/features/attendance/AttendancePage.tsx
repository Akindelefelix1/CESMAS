import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, CheckCheck, Clock3, MapPin, Plus, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { academicSessions, getCourseOfferings, getCourseRegistrations } from '@/features/registration/registration-store'
import type { CourseOffering } from '@/features/registration/registration-store'
import { attendanceStorageKey, getAttendanceSessions, getEligibleStudents, saveAttendanceSessions, type AttendanceMark, type AttendanceStatus, type ClassSession, type ClassStatus } from './attendance-store'
import './attendance.css'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'

const semesters: CourseOffering['semester'][] = ['First semester', 'Second semester']
const statusOptions: AttendanceStatus[] = ['Present', 'Late', 'Absent']
const today = () => new Date().toISOString().slice(0, 10)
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
  const [studyMode, setStudyMode] = useState<'On-site' | 'Virtual'>('On-site')
  const applicant = getApplicantSession()
  const studentId = role === 'Student' ? applicant?.applicationId ?? 'STU-DEMO-001' : ''
  const studentName = role === 'Student' ? applicant?.name ?? actorName : ''
  const assignedProgrammes = role === 'Class Tutor' ? getAssignedProgrammes(actorName) : []
  const scoped = useMemo(() => sessions.filter((item) => {
    if (canManageAll(role) || role === 'Student') return true
    if (role === 'Class Tutor') return assignedProgrammes.includes(offerings.find((course) => course.id === item.courseId)?.programme ?? '')
    return item.tutorName === actorName
  }), [sessions, role, actorName, assignedProgrammes.join('|'), offerings])
  const visible = role === 'Student' ? scoped.filter((item) => getEligibleStudents(item).some((student) => student.studentId === studentId)) : scoped
  const selectedSession = visible.find((item) => item.id === selected) ?? visible[0]
  const roster = selectedSession ? getEligibleStudents(selectedSession) : []
  const ownMark = selectedSession?.marks.find((mark) => mark.studentId === studentId)
  const canManageSession = !!selectedSession && (canManageAll(role) || (role === 'Class Tutor' ? assignedProgrammes.includes(offerings.find((course) => course.id === selectedSession.courseId)?.programme ?? '') : selectedSession.tutorName === actorName)) && role !== 'Student'
  const stats = useMemo(() => {
    const counts = visible.flatMap((item) => item.marks)
    const present = counts.filter((mark) => mark.status === 'Present').length
    const late = counts.filter((mark) => mark.status === 'Late').length
    return { classes: visible.length, open: visible.filter((item) => item.status === 'Open').length, checked: counts.length, present, rate: counts.length ? Math.round((present + late) * 100 / counts.length) : 0 }
  }, [visible])
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === attendanceStorageKey || event.key === null) setSessions(getAttendanceSessions())
      if (event.key === null || event.key === 'cesmas.course-offerings.v1') setOfferings(getCourseOfferings())
      if (event.key === null || event.key === 'cesmas.course-registrations.v1') setRegistrations(getCourseRegistrations())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const update = (next: ClassSession[]) => { setSessions(next); saveAttendanceSessions(next) }
  const addSession = (event: React.FormEvent) => {
    event.preventDefault()
    const course = offerings.find((item) => item.id === courseId)
    if (!course || !course.studyModes.includes(studyMode) || !date || endTime <= startTime) { toast.error('Choose a valid course, delivery mode and class time.'); return }
    const session: ClassSession = { id: `CLS-${Date.now()}`, courseId: course.id, courseCode: course.code, courseTitle: course.title, academicSession, semester, date, startTime, endTime, location: location.trim() || (studyMode === 'Virtual' ? 'Online class' : 'Classroom to be confirmed'), studyMode, tutorName: actorName, status: 'Scheduled', marks: [], createdAt: new Date().toISOString() }
    update([session, ...sessions]); setSelected(session.id); setCreating(false); setCourseId(''); toast.success('Class session scheduled')
  }
  const changeStatus = (nextStatus: ClassStatus) => {
    if (!selectedSession || !canManageSession) return
    update(sessions.map((item) => item.id === selectedSession.id ? { ...item, status: nextStatus } : item))
    toast.success(nextStatus === 'Open' ? 'Attendance is open for students' : nextStatus === 'Closed' ? 'Attendance register closed' : 'Class rescheduled')
  }
  const mark = (targetId: string, targetName: string, status: AttendanceStatus, by: AttendanceMark['markedBy']) => {
    if (!selectedSession || selectedSession.status !== 'Open') return
    const eligible = roster.some((item) => item.studentId === targetId)
    if (!eligible) { toast.error('Only students approved for this course and study mode can be marked.'); return }
    update(sessions.map((item) => {
      if (item.id !== selectedSession.id) return item
      const entry: AttendanceMark = { studentId: targetId, studentName: targetName, status, markedBy: by, markedAt: new Date().toISOString() }
      return { ...item, marks: [...item.marks.filter((existing) => existing.studentId !== targetId), entry] }
    }))
    toast.success(by === 'Student' ? 'Your attendance has been recorded' : `${targetName} marked ${status.toLowerCase()}`)
  }
  const offeringsForSemester = offerings.filter((item) => item.semester === semester && (role !== 'Class Tutor' || assignedProgrammes.includes(item.programme)))
  const activeOffering = offerings.find((item) => item.id === courseId)
  return <div className="page attendance-page">
    <div className="page-heading"><div><div className="eyebrow">TEACHING & LEARNING</div><h1>Class attendance</h1><p>{role === 'Student' ? 'View your eligible class sessions and check in while attendance is open.' : 'Schedule class sessions, control student check-in, and review cohort attendance.'}</p></div>{role !== 'Student' && <button className="button primary" onClick={() => setCreating(true)}><Plus size={16}/> Schedule class</button>}</div>
    <div className="attendance-metrics"><div className="card"><span>Class sessions</span><b>{stats.classes}</b><small>In your attendance workspace</small></div><div className="card"><span>Open registers</span><b>{stats.open}</b><small>Students can check in now</small></div><div className="card"><span>Check-ins recorded</span><b>{stats.checked}</b><small>{stats.present} present · {stats.checked - stats.present} late or absent</small></div><div className="card"><span>Attendance rate</span><b>{stats.rate}%</b><small>Present and late check-ins</small></div></div>
    <div className="attendance-workspace"><section className="card attendance-sessions"><div className="card-head"><div><h2>{role === 'Student' ? 'Your class sessions' : 'Scheduled classes'}</h2><p>{role === 'Class Tutor' ? 'Sessions you scheduled and control' : 'Select a session to view its attendance register'}</p></div></div>{visible.length ? <div className="attendance-session-list">{visible.map((item) => { const marked = item.marks.length; const enrolled = getEligibleStudents(item).length; return <button key={item.id} className={`attendance-session ${selectedSession?.id === item.id ? 'selected' : ''}`} onClick={() => setSelected(item.id)}><div className="session-date"><b>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { day: '2-digit' })}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short' })}</small></div><span className="session-summary"><b>{item.courseCode} · {item.courseTitle}</b><small>{item.startTime}–{item.endTime} · {item.studyMode} · {marked}/{enrolled} checked in</small></span><span className={`badge ${item.status === 'Open' ? 'success' : item.status === 'Closed' ? 'neutral' : 'pending'}`}>{item.status}</span></button> })}</div> : <div className="attendance-empty"><CalendarDays size={26}/><b>{role === 'Student' ? 'No eligible class sessions' : 'No classes scheduled yet'}</b><p>{role === 'Student' ? 'Approved course registrations will appear here when a tutor schedules a matching session.' : 'Schedule a class to create an attendance register for an enrolled cohort.'}</p></div>}</section>
      <section className="card attendance-register">{selectedSession ? <><div className="card-head register-head"><div><div className="eyebrow">{selectedSession.academicSession} · {selectedSession.semester}</div><h2>{selectedSession.courseCode} · {selectedSession.courseTitle}</h2><p><CalendarDays size={14}/> {new Date(`${selectedSession.date}T12:00:00`).toLocaleDateString()} · {selectedSession.startTime}–{selectedSession.endTime} <span>·</span> <MapPin size={14}/> {selectedSession.location} <span>·</span> {selectedSession.studyMode}</p></div><span className={`badge ${selectedSession.status === 'Open' ? 'success' : selectedSession.status === 'Closed' ? 'neutral' : 'pending'}`}>{selectedSession.status}</span></div>
        <div className="register-controls">{canManageSession && <>{selectedSession.status === 'Scheduled' && <button className="button primary" onClick={() => changeStatus('Open')}><Check size={15}/> Open attendance</button>}{selectedSession.status === 'Open' && <button className="button secondary" onClick={() => changeStatus('Closed')}><X size={15}/> Close register</button>}{selectedSession.status === 'Closed' && <button className="button secondary" onClick={() => changeStatus('Open')}><Check size={15}/> Reopen attendance</button>}</>}{role === 'Student' && <div className="student-checkin">{selectedSession.status !== 'Open' ? <span><Clock3 size={15}/> Check-in is {selectedSession.status.toLowerCase()}</span> : ownMark ? <span><CheckCheck size={15}/> You are marked {ownMark.status.toLowerCase()}</span> : <button className="button primary" onClick={() => mark(studentId, studentName, 'Present', 'Student')}><Check size={15}/> Mark me present</button>}</div>}</div>
        {canManageSession && <div className="register-summary"><span><Users size={15}/>{roster.length} approved students</span><span><CheckCheck size={15}/>{selectedSession.marks.length} marked</span><span><Clock3 size={15}/>{Math.max(0, roster.length - selectedSession.marks.length)} not marked</span></div>}
        {role === 'Student' ? <div className="student-attendance-card"><div className="module-icon"><CheckCheck size={19}/></div><div><b>{ownMark ? `Attendance: ${ownMark.status}` : 'Your attendance'}</b><p>{ownMark ? `Recorded by ${ownMark.markedBy.toLowerCase()} at ${new Date(ownMark.markedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : selectedSession.status === 'Open' ? 'Tap “Mark me present” to record your attendance for this class.' : 'Your check-in will be available when the tutor opens the register.'}</p></div></div> : <div className="attendance-roster"><div className="roster-heading"><h3>Enrolled student register</h3><span>{roster.length} students</span></div>{roster.length ? roster.map((student) => { const entry = selectedSession.marks.find((item) => item.studentId === student.studentId); return <div className="roster-row" key={student.studentId}><div className="roster-avatar">{student.studentName.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')}</div><span className="roster-person"><b>{student.studentName}</b><small>{student.studentId}</small></span>{entry ? <span className={`badge ${entry.status === 'Present' ? 'success' : entry.status === 'Late' ? 'pending' : 'neutral'}`}>{entry.status}</span> : <span className="unmarked">Not marked</span>}{canManageSession && selectedSession.status === 'Open' && <div className="mark-actions">{statusOptions.map((status) => <button key={status} className={`mark-button ${status.toLowerCase()} ${entry?.status === status ? 'active' : ''}`} title={`Mark ${student.studentName} ${status.toLowerCase()}`} onClick={() => mark(student.studentId, student.studentName, status, 'Tutor')}>{status === 'Present' ? <Check size={14}/> : status === 'Late' ? <Clock3 size={14}/> : <X size={14}/>}</button>)}</div>}</div> }) : <div className="attendance-empty compact"><Users size={23}/><b>No approved enrolments</b><p>Students appear after their course registrations are approved for this session and delivery mode.</p></div>}</div>}
      </> : <div className="attendance-empty"><CheckCheck size={27}/><b>Select a class to view its register</b><p>Attendance records are grouped by class, session, semester, and delivery mode.</p></div>}</section></div>
    {creating && <div className="attendance-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreating(false) }}><form className="card attendance-modal" onSubmit={addSession}><div className="card-head"><div><h2>Schedule class</h2><p>Create an attendance register for an enrolled cohort.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setCreating(false)}><X size={18}/></button></div><label>Course<select required value={courseId} onChange={(event) => { const nextId = event.target.value; setCourseId(nextId); const nextCourse = offerings.find((item) => item.id === nextId); if (nextCourse?.studyModes.length) setStudyMode(nextCourse.studyModes[0] as 'On-site' | 'Virtual') }}><option value="">Choose a course</option>{offeringsForSemester.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select></label><div className="attendance-form-grid"><label>Academic session<select value={academicSession} onChange={(event) => setAcademicSession(event.target.value)}>{academicSessions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Semester<select value={semester} onChange={(event) => { const value = event.target.value as CourseOffering['semester']; setSemester(value); const first = offerings.find((item) => item.semester === value); setCourseId(first?.id ?? '') }}>{semesters.map((item) => <option key={item}>{item}</option>)}</select></label><label>Class date<input type="date" required min={today()} value={date} onChange={(event) => setDate(event.target.value)}/></label><label>Delivery mode<select value={studyMode} onChange={(event) => setStudyMode(event.target.value as 'On-site' | 'Virtual')} disabled={!activeOffering}>{(activeOffering?.studyModes ?? ['On-site', 'Virtual']).map((mode) => <option key={mode}>{mode}</option>)}</select></label><label>Starts<input type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)}/></label><label>Ends<input type="time" required value={endTime} onChange={(event) => setEndTime(event.target.value)}/></label></div><label>{studyMode === 'Virtual' ? 'Meeting link or room' : 'Classroom'}<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder={studyMode === 'Virtual' ? 'Paste meeting link' : 'e.g. Science Block, Room 204'}/></label><div className="attendance-modal-foot"><span>{registrations.filter((row) => row.status === 'Approved' && row.courseId === courseId && row.academicSession === academicSession && row.semester === semester && row.studyMode === studyMode).length} approved enrolments</span><button type="button" className="button secondary" onClick={() => setCreating(false)}>Cancel</button><button type="submit" className="button primary"><Plus size={15}/> Schedule class</button></div></form></div>}
  </div>
}
