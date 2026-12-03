import { useEffect, useState } from 'react'
import { Check, ClipboardList, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { students } from '@/mocks/data'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import { attendanceStorageKey, getAttendanceSessions } from '@/features/attendance/attendance-store'
import { getCourseOfferings, getCourseRegistrations, registrationStorageKey, courseOfferingStorageKey } from '@/features/registration/registration-store'
import { getGradingScheme, gradingSchemesStorageKey } from './grading-store'
import { gradebookStorageKey, getGradebookRecords, saveGradebookRecords, type GradebookRecord } from './gradebook-store'
import './course-gradebook.css'

type RosterStudent = { studentId: string; studentName: string; programme: string }
const keyFor = (studentId: string, courseId: string, session: string, semester: string) => `${studentId}:${courseId}:${session}:${semester}`
export default function CourseGradebook({ role, actorName }: { role: Role; actorName: string }) {
  const canManageScores = ['Institution Administrator', 'Lecturer', 'Class Tutor'].includes(role)
  const applicant = getApplicantSession()
  const studentName = applicant?.name ?? actorName
  const studentId = applicant?.applicationId ?? students.find((student) => student.name.trim().toLowerCase() === studentName.trim().toLowerCase())?.id
  const [offerings, setOfferings] = useState(getCourseOfferings)
  const [registrations, setRegistrations] = useState(getCourseRegistrations)
  const [records, setRecords] = useState(getGradebookRecords)
  const [attendanceRefresh, setAttendanceRefresh] = useState(0)
  const assignedProgrammes = role === 'Class Tutor' ? getAssignedProgrammes(actorName) : []
  const courseOptions = offerings.filter((course) => (role !== 'Class Tutor' || assignedProgrammes.includes(course.programme)) && (role !== 'Lecturer' || course.lecturer.trim().toLowerCase() === actorName.trim().toLowerCase()) && (role !== 'Student' || registrations.some((registration) => registration.status === 'Approved' && registration.courseId === course.id && (registration.studentId === studentId || registration.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()))))
  const [courseId, setCourseId] = useState('')
  const course = courseOptions.find((item) => item.id === courseId) ?? courseOptions[0]
  const academicSession = course ? registrations.find((item) => item.courseId === course.id && item.status === 'Approved' && (role !== 'Student' || item.studentId === studentId || item.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()))?.academicSession ?? '2026/2027' : '2026/2027'
  const semester = course?.semester ?? 'First semester'
  const scheme = course ? getGradingScheme(academicSession, course.programme) : undefined
  const [drafts, setDrafts] = useState<Record<string, number | null>>({})
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (new Set<string | null>([gradebookStorageKey, gradingSchemesStorageKey, registrationStorageKey, courseOfferingStorageKey, attendanceStorageKey, null]).has(event.key)) {
        setRecords(getGradebookRecords())
        setOfferings(getCourseOfferings()); setRegistrations(getCourseRegistrations()); setAttendanceRefresh((value) => value + 1)
      }
    }
    const refreshGrades = () => setRecords(getGradebookRecords())
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refreshGrades)
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('focus', refreshGrades) }
  }, [])
  const roster: RosterStudent[] = (() => {
    if (!course) return []
    const approved = registrations.filter((row) => row.status === 'Approved' && row.courseId === course.id && row.academicSession === academicSession && row.semester === semester)
    if (role === 'Student') return approved.filter((row) => row.studentId === studentId || row.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()).map((row) => ({ studentId: row.studentId, studentName: row.studentName, programme: row.programme }))
    return [...new Map(approved.map((row) => [row.studentId, { studentId: row.studentId, studentName: row.studentName, programme: row.programme }])).values()]
  })()
  const scoreFor = (student: RosterStudent, criterionId: string) => {
    const key = `${keyFor(student.studentId, course?.id ?? '', academicSession, semester)}:${criterionId}`
    if (Object.hasOwn(drafts, key)) return drafts[key] ?? undefined
    return records.find((record) => keyFor(record.studentId, record.courseId, record.academicSession, record.semester) === keyFor(student.studentId, course?.id ?? '', academicSession, semester))?.scores[criterionId]
  }
  const attendanceRate = (student: RosterStudent) => {
    void attendanceRefresh
    const registration = registrations.find((item) => item.status === 'Approved' && item.studentId === student.studentId && item.courseId === course?.id && item.academicSession === academicSession && item.semester === semester)
    const sessions = getAttendanceSessions().filter((item) => item.courseId === course?.id && item.academicSession === academicSession && item.semester === semester && (!registration || item.studyMode === registration.studyMode) && item.status === 'Closed')
    if (!sessions.length) return undefined
    const attended = sessions.filter((item) => item.marks.some((mark) => mark.studentId === student.studentId && (mark.status === 'Present' || mark.status === 'Late'))).length
    return Math.round(attended * 100 / sessions.length)
  }
  const rowTotal = (student: RosterStudent) => {
    if (!scheme) return { points: 0, availableWeight: 0, complete: false }
    let points = 0; let availableWeight = 0; let complete = true
    for (const criterion of scheme.criteria) {
      if (criterion.weight === 0) continue
      const raw = criterion.category === 'attendance' ? attendanceRate(student) : scoreFor(student, criterion.id)
      if (raw === undefined) { complete = false; continue }
      availableWeight += criterion.weight; points += raw * criterion.weight / 100
    }
    return { points, availableWeight, complete }
  }
  const saveRow = (student: RosterStudent) => {
    if (!canManageScores || !course || !scheme) return
    const id = keyFor(student.studentId, course.id, academicSession, semester)
    if (scheme.criteria.some((criterion) => criterion.category !== 'attendance' && Object.hasOwn(drafts, `${id}:${criterion.id}`) && drafts[`${id}:${criterion.id}`] !== null && (!Number.isFinite(drafts[`${id}:${criterion.id}`]) || drafts[`${id}:${criterion.id}`]! < 0 || drafts[`${id}:${criterion.id}`]! > 100))) { toast.error('Enter component marks from 0 to 100.'); return }
    const previous = records.find((item) => keyFor(item.studentId, item.courseId, item.academicSession, item.semester) === id)
    const scores = { ...(previous?.scores ?? {}) }
    for (const criterion of scheme.criteria) if (criterion.category !== 'attendance') {
      const draftKey = `${id}:${criterion.id}`
      if (Object.hasOwn(drafts, draftKey)) {
        if (drafts[draftKey] === null) delete scores[criterion.id]
        else if (drafts[draftKey] !== undefined) scores[criterion.id] = drafts[draftKey]
      }
    }
    const updated: GradebookRecord = { studentId: student.studentId, courseId: course.id, academicSession, semester, scores, updatedAt: new Date().toISOString(), updatedBy: actorName }
    const next = [...records.filter((item) => keyFor(item.studentId, item.courseId, item.academicSession, item.semester) !== id), updated]
    saveGradebookRecords(next); setRecords(next); setDrafts((current) => { const clean = { ...current }; for (const criterion of scheme.criteria) delete clean[`${id}:${criterion.id}`]; return clean }); toast.success(`Marks saved for ${student.studentName}`)
  }
  return <section className="card course-gradebook"><div className="card-head"><div><h2>{role === 'Student' ? 'My course grades' : 'Course gradebook'}</h2><p>{role === 'Student' ? 'Your component marks, attendance and weighted total from active grading schemes.' : 'Record marks against the active scheme; attendance is calculated from closed class registers.'}</p></div><ClipboardList size={18}/></div>
    <div className="gradebook-controls"><label className="form-label">Course<select value={course?.id ?? ''} onChange={(event) => setCourseId(event.target.value)}><option value="">{role === 'Student' ? 'Choose an enrolled course' : 'Choose a course'}</option>{courseOptions.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}</select></label>{course && <div className="gradebook-course-context"><b>{course.programme}</b><span>{academicSession} · {semester} · {course.credits} credits</span></div>}</div>
    {!course ? <div className="gradebook-empty"><ClipboardList size={22}/><b>{role === 'Student' ? 'No registered courses to show' : 'No assigned courses available'}</b><span>{role === 'Student' ? 'Your grades appear here after you are enrolled in an approved course.' : 'Create course offerings and approve student registrations before entering marks.'}</span></div> : !scheme ? <div className="gradebook-empty"><b>No active grading scheme applies</b><span>An administrator must activate a grading scheme for {course.programme} in {academicSession} before course marks can be calculated.</span></div> : !roster.length ? <div className="gradebook-empty"><b>{role === 'Student' ? 'No approved enrollment found for this course' : 'No approved students on this course roster'}</b><span>Only approved course registrations are included in the gradebook.</span></div> : <><div className="gradebook-scheme-note"><Check size={14}/><span><b>{scheme.name}</b> · {scheme.criteria.reduce((sum, item) => sum + item.weight, 0)}% total weight</span><small>Marks are entered as percentages out of 100.</small></div><div className="table-scroll"><table><thead><tr>{role !== 'Student' && <th>STUDENT</th>}{scheme.criteria.map((criterion) => <th key={criterion.id}>{criterion.name.toUpperCase()}<small>{criterion.weight}% · {criterion.category === 'attendance' ? 'Auto from attendance' : 'Score / 100'}</small></th>)}<th>WEIGHTED TOTAL</th>{canManageScores && <th></th>}</tr></thead><tbody>{roster.map((student) => { const result = rowTotal(student); const id = keyFor(student.studentId, course.id, academicSession, semester); return <tr key={student.studentId}>{role !== 'Student' && <td><b>{student.studentName}</b><small>{student.studentId}</small></td>}{scheme.criteria.map((criterion) => { const value = criterion.category === 'attendance' ? attendanceRate(student) : scoreFor(student, criterion.id); return <td key={criterion.id}>{criterion.category === 'attendance' ? value === undefined ? <span className="gradebook-unmarked">No closed classes</span> : <span className="gradebook-attendance-value">{value}%</span> : canManageScores ? <input className="gradebook-score-input" type="number" min="0" max="100" step="0.1" aria-label={`${criterion.name} score for ${student.studentName}`} placeholder="—" value={scoreFor(student, criterion.id) ?? ''} onChange={(event) => { const score = event.target.value === '' ? null : Number(event.target.value); setDrafts((current) => ({ ...current, [`${id}:${criterion.id}`]: score })) }}/> : value === undefined ? <span className="gradebook-unmarked">Not entered</span> : <span>{value.toFixed(1)}%</span>}</td>})}<td><b>{result.points.toFixed(1)}</b><small>{result.complete ? 'Final total' : `${result.availableWeight}% weighted so far`}</small></td>{canManageScores && <td><button className="button primary small" onClick={() => saveRow(student)}><Save size={13}/> Save</button></td>}</tr>})}</tbody></table></div></>}
    </section>
}
