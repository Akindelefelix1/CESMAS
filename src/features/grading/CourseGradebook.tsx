import { useEffect, useState } from 'react'
import { Check, ClipboardList, Save, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { students } from '@/mocks/data'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import { attendanceStorageKey, getAttendanceSessions } from '@/features/attendance/attendance-store'
import { courseOfferingStorageKey, getCourseOfferings, getCourseRegistrations, registrationStorageKey } from '@/features/registration/registration-store'
import { getGradingScheme, gradingSchemesStorageKey } from './grading-store'
import { getGradebookRecords, getResultApprovalPolicy, gradebookStorageKey, resultApprovalPolicyChangedEvent, saveGradebookRecords, type ManagedGradebookRecord } from './gradebook-store'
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
  const [approvalPolicy, setApprovalPolicy] = useState(getResultApprovalPolicy)
  const [attendanceRefresh, setAttendanceRefresh] = useState(0)
  const [courseId, setCourseId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, number | null>>({})
  const assignedProgrammes = role === 'Class Tutor' ? getAssignedProgrammes(actorName) : []
  const studentRegistrations = registrations.filter((item) => item.status === 'Approved' && (item.studentId === studentId || item.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()))
  const courseOptions = offerings.filter((course) => (role !== 'Class Tutor' || assignedProgrammes.includes(course.programme))
    && (role !== 'Lecturer' || course.lecturer.trim().toLowerCase() === actorName.trim().toLowerCase())
    && (role !== 'Student' || records.some((record) => record.approvalStatus === 'Approved' && (record.studentId === studentId || record.studentName?.trim().toLowerCase() === studentName.trim().toLowerCase()) && record.courseId === course.id)
      && studentRegistrations.some((registration) => registration.courseId === course.id)))
  const course = courseOptions.find((item) => item.id === courseId) ?? courseOptions[0]
  const registration = course ? studentRegistrations.find((item) => item.courseId === course.id) : undefined
  const academicSession = registration?.academicSession ?? registrations.find((item) => item.courseId === course?.id && item.status === 'Approved')?.academicSession ?? '2026/2027'
  const semester = course?.semester ?? 'First semester'
  const scheme = course ? getGradingScheme(academicSession, course.programme) : undefined
  const canReviewResults = approvalPolicy.includes(role)

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (![gradebookStorageKey, gradingSchemesStorageKey, registrationStorageKey, courseOfferingStorageKey, attendanceStorageKey, null].includes(event.key)) return
      setRecords(getGradebookRecords())
      setOfferings(getCourseOfferings())
      setRegistrations(getCourseRegistrations())
      setApprovalPolicy(getResultApprovalPolicy())
      setAttendanceRefresh((value) => value + 1)
    }
    const refreshResults = () => { setRecords(getGradebookRecords()); setApprovalPolicy(getResultApprovalPolicy()) }
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refreshResults)
    window.addEventListener(resultApprovalPolicyChangedEvent, refreshResults)
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('focus', refreshResults); window.removeEventListener(resultApprovalPolicyChangedEvent, refreshResults) }
  }, [])

  const roster: RosterStudent[] = (() => {
    if (!course) return []
    const approved = registrations.filter((row) => row.status === 'Approved' && row.courseId === course.id && row.academicSession === academicSession && row.semester === semester)
    if (role === 'Student') return approved.filter((row) => row.studentId === studentId || row.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()).map((row) => ({ studentId: row.studentId, studentName: row.studentName, programme: row.programme }))
    return [...new Map(approved.map((row) => [row.studentId, { studentId: row.studentId, studentName: row.studentName, programme: row.programme }])).values()]
  })()

  const recordFor = (student: RosterStudent) => records.find((record) => keyFor(record.studentId, record.courseId, record.academicSession, record.semester) === keyFor(student.studentId, course?.id ?? '', academicSession, semester))
  const scoreFor = (student: RosterStudent, criterionId: string) => {
    const key = `${keyFor(student.studentId, course?.id ?? '', academicSession, semester)}:${criterionId}`
    if (Object.hasOwn(drafts, key)) return drafts[key] ?? undefined
    return recordFor(student)?.scores[criterionId]
  }
  const attendanceRate = (student: RosterStudent) => {
    void attendanceRefresh
    const studentRegistration = registrations.find((item) => item.status === 'Approved' && item.studentId === student.studentId && item.courseId === course?.id && item.academicSession === academicSession && item.semester === semester)
    const sessions = getAttendanceSessions().filter((item) => item.courseId === course?.id && item.academicSession === academicSession && item.semester === semester && (!studentRegistration || item.studyMode === studentRegistration.studyMode) && item.status === 'Closed')
    if (!sessions.length) return undefined
    return Math.round(sessions.filter((item) => item.marks.some((mark) => mark.studentId === student.studentId && (mark.status === 'Present' || mark.status === 'Late'))).length * 100 / sessions.length)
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
    const previous = recordFor(student)
    const scores = { ...(previous?.scores ?? {}) }
    for (const criterion of scheme.criteria) if (criterion.category !== 'attendance') {
      const draftKey = `${id}:${criterion.id}`
      if (Object.hasOwn(drafts, draftKey)) {
        if (drafts[draftKey] === null) delete scores[criterion.id]
        else if (drafts[draftKey] !== undefined) scores[criterion.id] = drafts[draftKey]
      }
    }
    const complete = scheme.criteria.every((criterion) => criterion.weight === 0 || (criterion.category === 'attendance' ? attendanceRate(student) !== undefined : Number.isFinite(scores[criterion.id])))
    const policy = getResultApprovalPolicy()
    const updated: ManagedGradebookRecord = { studentId: student.studentId, studentName: student.studentName, courseId: course.id, academicSession, semester, scores, updatedAt: new Date().toISOString(), updatedBy: actorName, approvalStatus: !complete ? 'Draft' : policy.length ? 'Pending approval' : 'Awaiting approval setup', approvalPolicy: policy, approvals: [] }
    const next = [...records.filter((item) => keyFor(item.studentId, item.courseId, item.academicSession, item.semester) !== id), updated]
    saveGradebookRecords(next); setRecords(next)
    setDrafts((current) => { const clean = { ...current }; for (const criterion of scheme.criteria) delete clean[`${id}:${criterion.id}`]; return clean })
    toast.success(complete ? policy.length ? `Marks saved for ${student.studentName} and sent for approval` : `Marks saved for ${student.studentName}; approval setup is required` : `Draft marks saved for ${student.studentName}`)
  }

  const approveResult = (student: RosterStudent) => {
    if (!course) return
    const current = recordFor(student)
    if (!current || current.approvalStatus !== 'Pending approval') return
    const policy = current.approvalPolicy?.length ? current.approvalPolicy : getResultApprovalPolicy()
    const approvals = current.approvals ?? []
    const nextRole = policy[approvals.length]
    if (!nextRole || role !== nextRole) return
    const updated: ManagedGradebookRecord = { ...current, approvalPolicy: policy, approvals: [...approvals, { role: nextRole, approvedBy: actorName, approvedAt: new Date().toISOString() }], approvalStatus: approvals.length + 1 >= policy.length ? 'Approved' : 'Pending approval', updatedAt: new Date().toISOString(), updatedBy: actorName }
    const id = keyFor(student.studentId, course.id, academicSession, semester)
    const next = records.map((record) => keyFor(record.studentId, record.courseId, record.academicSession, record.semester) === id ? updated : record)
    saveGradebookRecords(next); setRecords(next)
    toast.success(updated.approvalStatus === 'Approved' ? `Result approved and released for ${student.studentName}` : `Result approval recorded for ${student.studentName}`, { description: updated.approvalStatus === 'Approved' ? 'The student can now access this result.' : `Next approver: ${policy[approvals.length + 1]}` })
  }

  return <section className="card course-gradebook">
    <div className="card-head"><div><h2>{role === 'Student' ? 'My course grades' : 'Course gradebook'}</h2><p>{role === 'Student' ? 'Only approved results are released to you.' : 'Record marks and complete the institution approval stages before students can access results.'}</p></div><ClipboardList size={18}/></div>
    <div className="gradebook-controls"><label className="form-label">Course<select value={course?.id ?? ''} onChange={(event) => setCourseId(event.target.value)}><option value="">{role === 'Student' ? 'Choose an available result' : 'Choose a course'}</option>{courseOptions.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}</select></label>{course && <div className="gradebook-course-context"><b>{course.programme}</b><span>{academicSession} · {semester} · {course.credits} credits</span></div>}</div>
    {!course ? <div className="gradebook-empty"><ClipboardList size={22}/><b>{role === 'Student' ? 'No released results available' : 'No assigned courses available'}</b><span>{role === 'Student' ? 'Your results appear here after every administrator-configured approval stage is complete.' : 'Approve student registrations before entering marks.'}</span></div> : !scheme ? <div className="gradebook-empty"><b>No active grading scheme applies</b><span>An administrator must activate a grading scheme for {course.programme} in {academicSession} before course marks can be calculated.</span></div> : !roster.length ? <div className="gradebook-empty"><b>No approved students on this course roster</b><span>Only approved course registrations are included in the gradebook.</span></div> : <>
      <div className="gradebook-scheme-note"><Check size={14}/><span><b>{scheme.name}</b> · {scheme.criteria.reduce((sum, item) => sum + item.weight, 0)}% total weight</span><small>Marks are entered as percentages out of 100.</small></div>
      <div className="table-scroll"><table><thead><tr>{role !== 'Student' && <th>STUDENT</th>}{scheme.criteria.map((criterion) => <th key={criterion.id}>{criterion.name.toUpperCase()}<small>{criterion.weight}% · {criterion.category === 'attendance' ? 'Auto from attendance' : 'Score / 100'}</small></th>)}<th>WEIGHTED TOTAL</th>{(canManageScores || canReviewResults) && <th>STATUS / ACTION</th>}</tr></thead><tbody>{roster.map((student) => {
        const result = rowTotal(student)
        const saved = recordFor(student)
        const rowPolicy = saved?.approvalPolicy ?? approvalPolicy
        const nextApprover = rowPolicy[saved?.approvals?.length ?? 0]
        const canApprove = saved?.approvalStatus === 'Pending approval' && role === nextApprover
        return <tr key={student.studentId}>{role !== 'Student' && <td><b>{student.studentName}</b><small>{student.studentId}</small></td>}{scheme.criteria.map((criterion) => {
          const value = criterion.category === 'attendance' ? attendanceRate(student) : scoreFor(student, criterion.id)
          return <td key={criterion.id}>{role === 'Student' ? value === undefined ? '—' : `${value.toFixed(1)}%` : criterion.category === 'attendance' ? value === undefined ? <span className="gradebook-unmarked">No closed classes</span> : <span className="gradebook-attendance-value">{value}%</span> : canManageScores ? <input className="gradebook-score-input" type="number" min="0" max="100" step="0.1" aria-label={`${criterion.name} score for ${student.studentName}`} placeholder="—" value={scoreFor(student, criterion.id) ?? ''} onChange={(event) => { const score = event.target.value === '' ? null : Number(event.target.value); setDrafts((current) => ({ ...current, [`${keyFor(student.studentId, course.id, academicSession, semester)}:${criterion.id}`]: score })) }}/> : value === undefined ? <span className="gradebook-unmarked">Not entered</span> : <span>{value.toFixed(1)}%</span>}</td>
        })}<td><b>{result.points.toFixed(1)}</b><small>{role === 'Student' ? 'Released result' : saved?.approvalStatus ?? 'Not submitted'}</small></td>{(canManageScores || canReviewResults) && <td>{canApprove ? <button className="button primary small" onClick={() => approveResult(student)}><ShieldCheck size={13}/> Approve</button> : canManageScores && saved?.approvalStatus !== 'Pending approval' ? <button className="button secondary small" onClick={() => saveRow(student)}><Save size={13}/> Save marks</button> : <span className="muted">{saved?.approvalStatus ?? 'Not submitted'}</span>}</td>}</tr>
      })}</tbody></table></div>
    </>}
  </section>
}
