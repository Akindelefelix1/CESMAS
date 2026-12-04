import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, BookOpen, Check, Edit2, Plus, Power, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Role } from '@/types'
import { getAvailableApplicationProgrammes } from '@/features/admissions/applicant-auth'
import { academicSessions, getCourseOfferings } from '@/features/registration/registration-store'
import { gradingSchemesStorageKey, getGradingSchemes, gradingSessions, saveGradingSchemes, type GradingCategory, type GradingCriterion, type GradingScheme } from './grading-store'
import './grading.css'
import CourseGradebook from './CourseGradebook'
import { getGradebookRecords, resultApprovalPolicyChangedEvent, resultApprovalPolicyStorageKey, resultApprovalRoles, getResultApprovalPolicy, saveGradebookRecords, saveResultApprovalPolicy } from './gradebook-store'

const categoryLabels: Record<GradingCategory, string> = { attendance: 'Attendance', assessment: 'Continuous assessment', project: 'Projects / practicals', exam: 'Examination', other: 'Other criterion' }
const categories: GradingCategory[] = ['attendance', 'assessment', 'project', 'exam', 'other']
const newCriteria = (): GradingCriterion[] => [
  { id: `attendance-${Date.now()}`, name: 'Attendance', category: 'attendance', weight: 10 },
  { id: `assessment-${Date.now()}`, name: 'Continuous assessment', category: 'assessment', weight: 20 },
  { id: `project-${Date.now()}`, name: 'Projects and practicals', category: 'project', weight: 20 },
  { id: `exam-${Date.now()}`, name: 'Final examination', category: 'exam', weight: 50 },
]

export default function GradingPage({ role, actorName = role }: { role: Role; actorName?: string }) {
  const canManage = role === 'Institution Administrator'
  const [schemes, setSchemes] = useState(getGradingSchemes)
  const [approvalPolicy, setApprovalPolicy] = useState(getResultApprovalPolicy)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [academicSession, setAcademicSession] = useState(gradingSessions[0] ?? academicSessions[0] ?? '2026/2027')
  const [programme, setProgramme] = useState('All programmes')
  const [criteria, setCriteria] = useState<GradingCriterion[]>(newCriteria)
  const programmes = useMemo(() => [...new Set(['All programmes', ...getAvailableApplicationProgrammes(), ...getCourseOfferings().map((course) => course.programme)])], [])
  const totalWeight = criteria.reduce((sum, item) => sum + (Number(item.weight) || 0), 0)

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === gradingSchemesStorageKey || event.key === null) setSchemes(getGradingSchemes())
      if (event.key === resultApprovalPolicyStorageKey || event.key === null) setApprovalPolicy(getResultApprovalPolicy())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  const resetForm = () => { setEditingId(null); setName(''); setAcademicSession(gradingSessions[0] ?? '2026/2027'); setProgramme('All programmes'); setCriteria(newCriteria()) }
  const editScheme = (scheme: GradingScheme) => { setEditingId(scheme.id); setName(scheme.name); setAcademicSession(scheme.academicSession); setProgramme(scheme.programme); setCriteria(scheme.criteria.map((item) => ({ ...item }))); document.getElementById('grading-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  const saveScheme = (event: React.FormEvent) => {
    event.preventDefault()
    if (!canManage) return
    const cleanName = name.trim()
    if (cleanName.length < 3 || criteria.length < 2 || criteria.some((item) => item.name.trim().length < 2 || !Number.isInteger(Number(item.weight)) || Number(item.weight) < 0 || Number(item.weight) > 100)) { toast.error('Enter a scheme name and valid criterion names and weights.'); return }
    if (totalWeight !== 100) { toast.error(`Criteria weights must total 100%. Current total: ${totalWeight}%.`); return }
    if (criteria.filter((item) => item.category === 'attendance').length > 1) { toast.error('Use one attendance criterion per grading scheme.'); return }
    const item: GradingScheme = { id: editingId ?? `GRD-${Date.now()}`, name: cleanName, academicSession, programme, active: true, criteria: criteria.map((criterion) => ({ ...criterion, name: criterion.name.trim(), weight: Number(criterion.weight) })) }
    const next = [...schemes.filter((scheme) => scheme.id !== editingId && !(scheme.active && item.active && scheme.academicSession === item.academicSession && scheme.programme === item.programme)), item]
    saveGradingSchemes(next); setSchemes(next); resetForm(); toast.success('Grading scheme saved and activated')
  }
  const toggleActive = (scheme: GradingScheme) => {
    const active = !scheme.active
    const next = schemes.map((item) => item.id === scheme.id ? { ...item, active } : active && item.academicSession === scheme.academicSession && item.programme === scheme.programme ? { ...item, active: false } : item)
    saveGradingSchemes(next); setSchemes(next); toast.success(active ? 'Grading scheme activated' : 'Grading scheme deactivated')
  }
  const deleteScheme = (scheme: GradingScheme) => {
    if (!window.confirm(`Delete the ${scheme.name} grading scheme?`)) return
    const next = schemes.filter((item) => item.id !== scheme.id); saveGradingSchemes(next); setSchemes(next); if (editingId === scheme.id) resetForm(); toast.success('Grading scheme deleted')
  }
  const updateCriterion = (id: string, updates: Partial<GradingCriterion>) => setCriteria((current) => current.map((item) => item.id === id ? { ...item, ...updates } : item))
  const addCriterion = () => setCriteria((current) => [...current, { id: `criterion-${Date.now()}`, name: '', category: 'other', weight: 0 }])
  const saveApprovalPolicy = () => {
    if (!canManage) return
    if (!approvalPolicy.length) { toast.error('Choose at least one approval stage before saving.'); return }
    saveResultApprovalPolicy(approvalPolicy)
    const records = getGradebookRecords().map((record) => record.approvalStatus === 'Awaiting approval setup'
      ? { ...record, approvalPolicy, approvals: [], approvalStatus: 'Pending approval' as const }
      : record)
    saveGradebookRecords(records)
    window.dispatchEvent(new Event(resultApprovalPolicyChangedEvent))
    toast.success('Result approval process saved', { description: `Approval order: ${approvalPolicy.join(' → ')}` })
  }
  const moveApprovalStage = (index: number, offset: -1 | 1) => setApprovalPolicy((current) => {
    const target = index + offset
    if (target < 0 || target >= current.length) return current
    const next = [...current]
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    return next
  })

  return <div className="page grading-page"><div className="page-heading"><div><div className="eyebrow">ACADEMIC SERVICES</div><h1>Grading system</h1><p>{canManage ? 'Define the grading criteria and percentage contribution used to calculate each course result.' : 'View the active grading criteria and percentage contributions for each academic session.'}</p></div>{canManage && <button className="button primary" onClick={() => { resetForm(); document.getElementById('grading-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}><Plus size={15}/> New grading scheme</button>}</div>
    <section className="card grading-explainer"><span className="grading-explainer-icon"><BookOpen size={19}/></span><div><b>Criteria must add up to 100%</b><p>Set the contribution for attendance, continuous assessment, projects or practicals, examinations, and any additional criteria used by your institution. The active scheme applies to its academic session and programme.</p></div><strong>{schemes.filter((item) => item.active).length} active</strong></section>
    <section className="card result-approval-policy"><div className="card-head"><div><h2>Result approval process</h2><p>{canManage ? 'Choose and order the roles that must approve a complete result before it is released to students.' : 'Students can access results only after every configured approval stage is complete.'}</p></div><span className={`badge ${approvalPolicy.length ? 'success' : 'pending'}`}>{approvalPolicy.length ? `${approvalPolicy.length} stages` : 'Not configured'}</span></div>
      {canManage ? <><div className="approval-stage-picker">{resultApprovalRoles.map((item) => <label key={item}><input type="checkbox" checked={approvalPolicy.includes(item)} onChange={() => setApprovalPolicy((current) => current.includes(item) ? current.filter((roleItem) => roleItem !== item) : [...current, item])}/><span>{item}</span></label>)}</div>{approvalPolicy.length > 0 && <ol className="approval-stage-order">{approvalPolicy.map((item, index) => <li key={`${item}-${index}`}><span><b>Stage {index + 1}</b>{item}</span><div><button type="button" className="icon-button" aria-label={`Move ${item} approval stage up`} disabled={index === 0} onClick={() => moveApprovalStage(index, -1)}><ArrowUp size={14}/></button><button type="button" className="icon-button" aria-label={`Move ${item} approval stage down`} disabled={index === approvalPolicy.length - 1} onClick={() => moveApprovalStage(index, 1)}><ArrowDown size={14}/></button></div></li>)}</ol>}<button className="button primary" onClick={saveApprovalPolicy}><Check size={14}/> Save approval process</button></> : <ol className="approval-stage-order">{approvalPolicy.length ? approvalPolicy.map((item, index) => <li key={`${item}-${index}`}><span><b>Stage {index + 1}</b>{item}</span></li>) : <li>Waiting for an administrator to configure the approval stages.</li>}</ol>}
    </section>
    {canManage && <form id="grading-editor" className="card grading-editor" onSubmit={saveScheme}><div className="card-head"><div><h2>{editingId ? 'Edit grading scheme' : 'Create grading scheme'}</h2><p>Choose the programme scope and set criteria to a total of 100%.</p></div>{editingId && <button type="button" className="button secondary small" onClick={resetForm}><X size={14}/> Cancel edit</button>}</div><div className="grading-scheme-fields"><label>Scheme name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Undergraduate standard grading"/></label><label>Academic session<select value={academicSession} onChange={(event) => setAcademicSession(event.target.value)}>{[...new Set([...gradingSessions, ...academicSessions])].map((item) => <option key={item}>{item}</option>)}</select></label><label>Programme scope<select value={programme} onChange={(event) => setProgramme(event.target.value)}>{programmes.map((item) => <option key={item}>{item}</option>)}</select></label></div><div className="grading-criteria-heading"><div><h3>Grading criteria</h3><p>Name each component and enter its percentage of the final grade.</p></div><button type="button" className="button secondary small" onClick={addCriterion}><Plus size={13}/> Add criterion</button></div><div className="grading-criteria-list">{criteria.map((criterion) => <div className="grading-criterion-row" key={criterion.id}><label>Criterion<input value={criterion.name} onChange={(event) => updateCriterion(criterion.id, { name: event.target.value })} placeholder="e.g. Laboratory work"/></label><label>Category<select value={criterion.category} onChange={(event) => updateCriterion(criterion.id, { category: event.target.value as GradingCategory })}>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></label><label>Weight (%)<input type="number" min="0" max="100" step="1" value={criterion.weight} onChange={(event) => updateCriterion(criterion.id, { weight: Number(event.target.value) })}/></label><button type="button" className="icon-button danger-icon" aria-label={`Remove ${criterion.name || 'criterion'}`} disabled={criteria.length <= 2} onClick={() => setCriteria((current) => current.filter((item) => item.id !== criterion.id))}><Trash2 size={15}/></button></div>)}</div><div className={`grading-total ${totalWeight === 100 ? 'valid' : 'invalid'}`}><span>Weight total</span><b>{totalWeight}%</b><small>{totalWeight === 100 ? 'Ready to activate' : totalWeight < 100 ? `${100 - totalWeight}% remaining` : `${totalWeight - 100}% over the required total`}</small></div><div className="grading-editor-actions"><button type="submit" className="button primary"><Check size={15}/>{editingId ? 'Save and activate scheme' : 'Save and activate'}</button></div></form>}
    <section className="card grading-schemes"><div className="card-head"><div><h2>Grading schemes</h2><p>Active schemes are selected by academic session and programme.</p></div></div>{schemes.length ? schemes.map((scheme) => <article className="grading-scheme-card" key={scheme.id}><header><div><span className={`badge ${scheme.active ? 'success' : 'neutral'}`}>{scheme.active ? 'Active' : 'Inactive'}</span><h3>{scheme.name}</h3><p>{scheme.academicSession} · {scheme.programme}</p></div>{canManage && <div className="grading-scheme-actions"><button className="button secondary small" onClick={() => toggleActive(scheme)}><Power size={13}/>{scheme.active ? 'Deactivate' : 'Activate'}</button><button className="icon-button" aria-label={`Edit ${scheme.name}`} onClick={() => editScheme(scheme)}><Edit2 size={14}/></button><button className="icon-button danger-icon" aria-label={`Delete ${scheme.name}`} onClick={() => deleteScheme(scheme)}><Trash2 size={14}/></button></div>}</header><div className="grading-weights">{scheme.criteria.map((criterion) => <div className="grading-weight" key={criterion.id}><span>{criterion.name}</span><b>{criterion.weight}%</b><i><em style={{ width: `${criterion.weight}%` }}/></i></div>)}</div><footer><span>{scheme.criteria.length} criteria</span><span>Total <b>{scheme.criteria.reduce((sum, item) => sum + item.weight, 0)}%</b></span></footer></article>) : <div className="academic-empty">No grading schemes configured. Create one to define how course marks contribute to student grades.</div>}</section>
    <CourseGradebook role={role} actorName={actorName}/>
  </div>
}
