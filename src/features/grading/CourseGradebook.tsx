import { useEffect, useMemo, useState } from 'react'
import { Check, ClipboardList, Save, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { loadRegistrationDashboard, type RegistrationOffering } from '@/features/registration/registration-api'
import { loadGradingDashboard, loadGradebook, saveGradebookMarks, approveGradebookResult, type GradebookData, type GradebookStudent } from './grading-api'
import './course-gradebook.css'

export default function CourseGradebook({ role, actorName }: { role: Role; actorName: string }) {
  const [offerings, setOfferings] = useState<RegistrationOffering[]>([])
  const [schemes, setSchemes] = useState<Awaited<ReturnType<typeof loadGradingDashboard>>['schemes']>([])
  const [policy, setPolicy] = useState<Role[]>([])
  const [canEnterMarks, setCanEnterMarks] = useState(false)
  const [canApprove, setCanApprove] = useState(false)
  const [courseId, setCourseId] = useState('')
  const [data, setData] = useState<GradebookData | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Record<string, number | null>>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const canManage = canEnterMarks

  useEffect(() => {
    let alive = true
    void Promise.all([loadGradingDashboard(), loadRegistrationDashboard({ academicSession: '2026/2027', semester: 'First semester', programme: 'All programmes', level: 'All levels' })])
      .then(([grading, registration]) => { if (!alive) return; setSchemes(grading.schemes); setPolicy(grading.approvalPolicy); setCanEnterMarks(grading.permissions.canManage); setCanApprove(grading.permissions.canApprove); const available = registration.offerings.filter((item) => role !== 'Student' || registration.registrations.some((row) => row.courseId === item.id && row.status === 'Approved')); setOfferings(available); setCourseId((current) => current || available[0]?.id || '') })
      .catch((cause) => { if (alive) setError(cause instanceof Error ? cause.message : 'Could not load the course gradebook.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [role])

  useEffect(() => {
    if (!courseId) { setData(null); return }
    let alive = true
    const load = async () => {
      try {
        const [gradebook, grading] = await Promise.all([loadGradebook(courseId), loadGradingDashboard()])
        if (!alive) return
        setData(gradebook); setSchemes(grading.schemes); setPolicy(grading.approvalPolicy); setCanEnterMarks(grading.permissions.canManage); setCanApprove(grading.permissions.canApprove)
      } catch (cause) { if (alive) { setError(cause instanceof Error ? cause.message : 'Could not load course gradebook.'); setData(null) } }
    }
    void load()
    return () => { alive = false }
  }, [courseId])

  const selected = offerings.find((item) => item.id === courseId) ?? offerings[0]
  const scheme = selected ? schemes.find((item) => item.active && item.academicSession === selected.academicSession && item.programme === selected.programme) ?? schemes.find((item) => item.active && item.academicSession === selected.academicSession && item.programme === 'All programmes') : undefined
  const totalWeight = scheme?.criteria.reduce((sum, item) => sum + item.weight, 0) ?? 0
  const courseRows = data?.students ?? []
  const visibleRows = role === 'Student' ? courseRows.filter((item) => item.status === 'APPROVED') : courseRows
  const scoreValue = (student: GradebookStudent, criterionId: string) => drafts[student.studentId]?.[criterionId] ?? student.scores[criterionId] ?? ''

  const save = async (student: GradebookStudent) => {
    if (!scheme || !selected) return
    const values: Record<string, number> = { ...student.scores }
    for (const [key, value] of Object.entries(drafts[student.studentId] ?? {})) if (value === null) delete values[key]; else if (value !== undefined) values[key] = value
    const valid = scheme.criteria.every((item) => item.weight === 0 || Number.isFinite(values[item.id]))
    if (!valid) { toast.error('Enter a score for every required criterion before submitting the result.'); return }
    setBusyId(student.studentId)
    try { await saveGradebookMarks(student.studentId, selected.id, values); const fresh = await loadGradebook(selected.id); setData(fresh); setDrafts((current) => { const next = { ...current }; delete next[student.studentId]; return next }); toast.success(`Marks saved for ${student.studentName}`) }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not save marks.') }
    finally { setBusyId('') }
  }
  const approve = async (student: GradebookStudent) => {
    if (!selected) return
    setBusyId(student.studentId)
    try { await approveGradebookResult(student.studentId, selected.id); setData(await loadGradebook(selected.id)); toast.success(`Approval recorded for ${student.studentName}`) }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not approve result.') }
    finally { setBusyId('') }
  }
  const total = (student: GradebookStudent) => scheme?.criteria.reduce((sum, item) => sum + (Number(student.scores[item.id]) || 0) * item.weight / 100, 0) ?? 0
  const filteredOfferings = useMemo(() => offerings.filter((item) => role !== 'Lecturer' || item.lecturer.trim().toLowerCase() === actorName.trim().toLowerCase()), [offerings, role, actorName])

  return <section className="card course-gradebook"><div className="card-head"><div><h2>{role === 'Student' ? 'My course grades' : 'Course gradebook'}</h2><p>{role === 'Student' ? 'Results become visible after the full approval process.' : 'Enter course marks and follow each result through approval.'}</p></div><ClipboardList size={18}/></div>
    {error && <div className="grading-inline-error" role="alert">{error}</div>}
    <div className="gradebook-controls"><label className="form-label">Course<select value={selected?.id ?? ''} onChange={(event) => setCourseId(event.target.value)}><option value="">Choose a course</option>{filteredOfferings.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}</select></label>{selected && <div className="gradebook-course-context"><b>{selected.programme}</b><span>{selected.academicSession} · {selected.semester} · {selected.credits} credits</span></div>}</div>
    {loading ? <div className="gradebook-empty">Loading courses…</div> : !selected ? <div className="gradebook-empty"><ClipboardList size={22}/><b>No course offerings available</b><span>Course offerings are loaded from your institution’s course registration records.</span></div> : !scheme ? <div className="gradebook-empty"><b>No active grading scheme applies</b><span>Create and activate a scheme for {selected.programme} or All programmes in {selected.academicSession}.</span></div> : !data ? <div className="gradebook-empty">Loading course roster…</div> : !visibleRows.length ? <div className="gradebook-empty"><b>No approved students on this course roster</b><span>Approved course registrations appear here automatically.</span></div> : <>
      <div className="gradebook-scheme-note"><Check size={14}/><span><b>{scheme.name}</b> · {totalWeight}% total weight</span><small>Marks are entered as scores out of 100.</small></div>
      <div className="table-scroll"><table><thead><tr>{role !== 'Student' && <th>STUDENT</th>}{scheme.criteria.map((criterion) => <th key={criterion.id}>{criterion.name.toUpperCase()}<small>{criterion.weight}% · score / 100</small></th>)}<th>WEIGHTED TOTAL</th>{(canManage || (canApprove && policy.includes(role))) && <th>STATUS / ACTION</th>}</tr></thead><tbody>{visibleRows.map((student) => { const nextApprover = student.approvalPolicy[student.approvals.length]; const canReview = canApprove && student.status === 'PENDING_APPROVAL' && nextApprover === role; return <tr key={student.studentId}>{role !== 'Student' && <td><b>{student.studentName}</b><small>{student.studentId}</small></td>}{scheme.criteria.map((criterion) => <td key={criterion.id}>{role === 'Student' ? `${(student.scores[criterion.id] ?? 0).toFixed(1)}%` : canManage ? <input className="gradebook-score-input" type="number" min="0" max="100" step="0.1" aria-label={`${criterion.name} score for ${student.studentName}`} value={scoreValue(student, criterion.id)} onChange={(event) => { const value = event.target.value === '' ? null : Number(event.target.value); setDrafts((current) => ({ ...current, [student.studentId]: { ...current[student.studentId], [criterion.id]: value } })) }}/> : Number.isFinite(student.scores[criterion.id]) ? `${student.scores[criterion.id]}%` : '—'}</td>)}<td><b>{total(student).toFixed(1)}</b><small>{student.status.replaceAll('_', ' ').toLowerCase()}</small></td>{(canManage || (canApprove && policy.includes(role))) && <td>{canReview ? <button className="button primary small" disabled={busyId === student.studentId} onClick={() => void approve(student)}><ShieldCheck size={13}/> Approve</button> : canManage && student.status !== 'PENDING_APPROVAL' ? <button className="button secondary small" disabled={busyId === student.studentId} onClick={() => void save(student)}><Save size={13}/> Save marks</button> : <span className="muted">{student.status.replaceAll('_', ' ').toLowerCase()}</span>}</td>}</tr> })}</tbody></table></div>
    </>}
  </section>
}
