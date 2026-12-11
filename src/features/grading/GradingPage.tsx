import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, BookOpen, Check, Edit2, Ellipsis, Plus, Power, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import type { Role } from '@/types'
import { type GradingCategory, type GradingCriterion, type GradingScheme } from './grading-store'
import { deleteGradingScheme, loadGradingDashboard, saveApprovalPolicy as persistApprovalPolicy, saveGradingScheme, setGradingSchemeActive, type GradingDashboard } from './grading-api'
import './grading.css'
import CourseGradebook from './CourseGradebook'
import { resultApprovalRoles } from './gradebook-store'
import ActionDialog from '@/shared/ActionDialog'

const categoryLabels: Record<GradingCategory, string> = { attendance: 'Attendance', assessment: 'Continuous assessment', project: 'Projects / practicals', exam: 'Examination', other: 'Other criterion' }
const categories: GradingCategory[] = ['attendance', 'assessment', 'project', 'exam', 'other']
const makeCriteria = (): GradingCriterion[] => [
  { id: `attendance-${crypto.randomUUID()}`, name: 'Attendance', category: 'attendance', weight: 10 },
  { id: `assessment-${crypto.randomUUID()}`, name: 'Continuous assessment', category: 'assessment', weight: 20 },
  { id: `project-${crypto.randomUUID()}`, name: 'Projects and practicals', category: 'project', weight: 20 },
  { id: `exam-${crypto.randomUUID()}`, name: 'Final examination', category: 'exam', weight: 50 },
]

export default function GradingPage({ role, actorName = role }: { role: Role; actorName?: string }) {
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const [activeSection, setActiveSection] = useState<'schemes' | 'approval' | 'gradebook'>('schemes')
  const [actionScheme, setActionScheme] = useState<GradingScheme | null>(null)
  const [data, setData] = useState<GradingDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string>()
  const [name, setName] = useState('')
  const [academicSession, setAcademicSession] = useState('')
  const [programme, setProgramme] = useState('All programmes')
  const [criteria, setCriteria] = useState(makeCriteria)
  const [approvalPolicy, setApprovalPolicy] = useState<Role[]>([])
  const schemes = data?.schemes ?? []
  const canManage = data?.permissions.canManage ?? false
  const programmes = data?.programmes ?? ['All programmes']
  const sessions = data?.sessions ?? []
  const totalWeight = useMemo(() => criteria.reduce((sum, item) => sum + (Number(item.weight) || 0), 0), [criteria])

  const refresh = async () => {
    try { const result = await loadGradingDashboard(); setError(''); setData(result); setApprovalPolicy(result.approvalPolicy); setAcademicSession((current) => result.sessions.includes(current) ? current : result.currentSession) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load grading system.') }
    finally { setLoading(false) }
  }
  // oxlint-disable-next-line react/set-state-in-effect -- The API response initializes the scheme editor and permissions.
  useEffect(() => { void refresh() }, [])
  const reset = () => { setEditingId(undefined); setName(''); setAcademicSession(data?.currentSession ?? sessions[0] ?? ''); setProgramme('All programmes'); setCriteria(makeCriteria()) }
  const edit = (scheme: GradingScheme) => { setActiveSection('schemes'); setEditingId(scheme.id); setName(scheme.name); setAcademicSession(scheme.academicSession); setProgramme(scheme.programme); setCriteria(scheme.criteria.map((item) => ({ ...item }))); window.requestAnimationFrame(() => document.getElementById('grading-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' })) }
  const startNewScheme = () => { setActiveSection('schemes'); reset() }
  const saveScheme = async (event: React.FormEvent) => {
    event.preventDefault(); if (!canManage || busy) return
    if (name.trim().length < 3 || criteria.length < 2 || criteria.some((item) => item.name.trim().length < 2 || !Number.isInteger(Number(item.weight)) || Number(item.weight) < 0 || Number(item.weight) > 100)) { toast.error('Enter a scheme name and valid criterion names and weights.'); return }
    if (totalWeight !== 100) { toast.error(`Criteria weights must total 100%. Current total: ${totalWeight}%.`); return }
    if (criteria.filter((item) => item.category === 'attendance').length > 1) { toast.error('Use one attendance criterion per grading scheme.'); return }
    setBusy(true)
    try { const next = await saveGradingScheme({ name: name.trim(), academicSession, programme, criteria: criteria.map((item) => ({ ...item, name: item.name.trim(), weight: Number(item.weight) })) }, editingId); setData(next); reset(); toast.success('Grading scheme saved and activated') }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not save grading scheme.') }
    finally { setBusy(false) }
  }
  const toggleActive = async (scheme: GradingScheme) => { try { setData(await setGradingSchemeActive(scheme.id, !scheme.active)); toast.success(scheme.active ? 'Grading scheme deactivated' : 'Grading scheme activated') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not update grading scheme.') } }
  const remove = async (scheme: GradingScheme) => { if (!await confirm({ title: 'Delete grading scheme?', description: `Delete the ${scheme.name} grading scheme? This action cannot be undone.`, confirmLabel: 'Delete scheme', destructive: true })) return; try { await deleteGradingScheme(scheme.id); setData((current) => current ? { ...current, schemes: current.schemes.filter((item) => item.id !== scheme.id) } : current); if (editingId === scheme.id) reset(); toast.success('Grading scheme deleted') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not delete grading scheme.') } }
  const savePolicy = async () => { if (!canManage || !approvalPolicy.length) { toast.error('Choose at least one approval stage.'); return } try { await persistApprovalPolicy(approvalPolicy); toast.success('Result approval process saved') } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not save approval process.') } }
  const movePolicy = (index: number, delta: -1 | 1) => setApprovalPolicy((current) => { const target = index + delta; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target]!, next[index]!]; return next })
  const addCriterion = () => setCriteria((current) => [...current, { id: `criterion-${crypto.randomUUID()}`, name: '', category: 'other', weight: 0 }])

  return <div className="page grading-page" aria-busy={loading}>{confirmDialog}<ActionDialog open={Boolean(actionScheme)} title={actionScheme ? `${actionScheme.name} actions` : 'Grading scheme actions'} description={actionScheme ? `${actionScheme.academicSession} · ${actionScheme.programme}` : undefined} onClose={() => setActionScheme(null)} actions={actionScheme ? [{ label: actionScheme.active ? 'Deactivate scheme' : 'Activate scheme', icon: <Power size={15}/>, onSelect: () => void toggleActive(actionScheme) }, { label: 'Edit scheme', icon: <Edit2 size={15}/>, onSelect: () => edit(actionScheme) }, { label: 'Delete scheme', icon: <Trash2 size={15}/>, destructive: true, onSelect: () => void remove(actionScheme) }] : []}/>
    <div className="page-heading" aria-busy={loading}><div><div className="eyebrow">ACADEMIC SERVICES</div><h1>Grading system</h1><p>{canManage ? 'Set course assessment weights and the approval path for releasing results.' : 'Review active grading criteria and the result approval path.'}</p></div>{canManage && <button className="button primary" onClick={startNewScheme}><Plus size={15}/> New grading scheme</button>}</div>
    {loading ? <section className="card grading-state">Loading grading settings…</section> : error ? <section className="card grading-state grading-error"><b>Could not load grading system</b><span>{error}</span><button className="button secondary" onClick={() => { setLoading(true); void refresh() }}>Try again</button></section> : <>
      <nav className="grading-section-tabs" role="group" aria-label="Grading system sections">
        <button type="button" aria-pressed={activeSection === 'schemes'} aria-controls="grading-panel-schemes" className={activeSection === 'schemes' ? 'active' : ''} onClick={() => setActiveSection('schemes')}>Grading schemes <span>{schemes.length}</span></button>
        <button type="button" aria-pressed={activeSection === 'approval'} aria-controls="grading-panel-approval" className={activeSection === 'approval' ? 'active' : ''} onClick={() => setActiveSection('approval')}>Approval process <span>{approvalPolicy.length}</span></button>
        <button type="button" aria-pressed={activeSection === 'gradebook'} aria-controls="grading-panel-gradebook" className={activeSection === 'gradebook' ? 'active' : ''} onClick={() => setActiveSection('gradebook')}>Course gradebook</button>
      </nav>
      {activeSection === 'schemes' && <div className="grading-tab-panel" role="tabpanel" id="grading-panel-schemes" aria-labelledby="grading-tab-schemes">
      <section className="card grading-explainer"><span className="grading-explainer-icon"><BookOpen size={19}/></span><div><b>Clear weights. Consistent results.</b><p>Criteria weights must add up to 100%. A scheme is selected by academic session and programme.</p></div><strong>{schemes.filter((item) => item.active).length} active</strong></section>
      {canManage && <form id="grading-editor" className="card grading-editor" onSubmit={(event) => void saveScheme(event)}><div className="card-head"><div><h2>{editingId ? 'Edit grading scheme' : 'Create grading scheme'}</h2><p>Set an institution-wide or programme-specific scheme.</p></div>{editingId && <button type="button" className="button secondary small" onClick={reset}><X size={14}/> Cancel edit</button>}</div><div className="grading-scheme-fields"><label>Scheme name<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Undergraduate standard grading"/></label><label>Academic session<select required value={academicSession} onChange={(event) => setAcademicSession(event.target.value)}>{sessions.map((item) => <option key={item}>{item}</option>)}</select></label><label>Programme scope<select value={programme} onChange={(event) => setProgramme(event.target.value)}>{programmes.map((item) => <option key={item}>{item}</option>)}</select></label></div><div className="grading-criteria-heading"><div><h3>Grading criteria</h3><p>Name each component and enter its percentage of the final grade.</p></div><button type="button" className="button secondary small" onClick={addCriterion}><Plus size={13}/> Add criterion</button></div><div className="grading-criteria-list">{criteria.map((criterion) => <div className="grading-criterion-row" key={criterion.id}><label>Criterion<input value={criterion.name} onChange={(event) => setCriteria((current) => current.map((item) => item.id === criterion.id ? { ...item, name: event.target.value } : item))} placeholder="e.g. Laboratory work"/></label><label>Category<select value={criterion.category} onChange={(event) => setCriteria((current) => current.map((item) => item.id === criterion.id ? { ...item, category: event.target.value as GradingCategory } : item))}>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></label><label>Weight (%)<input type="number" min="0" max="100" step="1" value={criterion.weight} onChange={(event) => setCriteria((current) => current.map((item) => item.id === criterion.id ? { ...item, weight: Number(event.target.value) } : item))}/></label><button type="button" className="icon-button danger-icon" aria-label={`Remove ${criterion.name || 'criterion'}`} disabled={criteria.length <= 2} onClick={() => setCriteria((current) => current.filter((item) => item.id !== criterion.id))}><Trash2 size={15}/></button></div>)}</div><div className={`grading-total ${totalWeight === 100 ? 'valid' : 'invalid'}`}><span>Weight total</span><b>{totalWeight}%</b><small>{totalWeight === 100 ? 'Ready to activate' : totalWeight < 100 ? `${100 - totalWeight}% remaining` : `${totalWeight - 100}% over the required total`}</small></div><div className="grading-editor-actions"><button type="submit" className="button primary" disabled={busy || !sessions.length}><Check size={15}/>{busy ? 'Saving…' : editingId ? 'Save and activate scheme' : 'Save and activate'}</button></div></form>}
      <section className="card grading-schemes"><div className="card-head"><div><h2>Grading schemes</h2><p>Active schemes apply to their academic session and programme.</p></div></div>{schemes.length ? schemes.map((scheme) => <article className="grading-scheme-card" key={scheme.id}><header><div><span className={`badge ${scheme.active ? 'success' : 'neutral'}`}>{scheme.active ? 'Active' : 'Inactive'}</span><h3>{scheme.name}</h3><p>{scheme.academicSession} · {scheme.programme}</p></div>{canManage && <button className="button secondary small grading-scheme-action-trigger" aria-label={`Actions for ${scheme.name}`} onClick={() => setActionScheme(scheme)}><Ellipsis size={15}/> Actions</button>}</header><div className="grading-weights">{scheme.criteria.map((criterion) => <div className="grading-weight" key={criterion.id}><span>{criterion.name}</span><b>{criterion.weight}%</b><i><em style={{ width: `${criterion.weight}%` }}/></i></div>)}</div><footer><span>{scheme.criteria.length} criteria</span><span>Total <b>{scheme.criteria.reduce((sum, item) => sum + item.weight, 0)}%</b></span></footer></article>) : <div className="academic-empty">No grading schemes configured. Create one to define how course marks contribute to student grades.</div>}</section>
      </div>}
      {activeSection === 'approval' && <section className="card result-approval-policy grading-tab-panel" role="tabpanel" id="grading-panel-approval" aria-labelledby="grading-tab-approval"><div className="card-head"><div><h2>Result approval process</h2><p>{canManage ? 'Choose the roles that approve complete results, then set the order.' : 'Results are released after all configured approval stages are complete.'}</p></div><span className={`badge ${approvalPolicy.length ? 'success' : 'pending'}`}>{approvalPolicy.length ? `${approvalPolicy.length} stages` : 'Not configured'}</span></div>
        {canManage ? <><div className="approval-stage-picker">{resultApprovalRoles.map((item) => <label key={item}><input type="checkbox" checked={approvalPolicy.includes(item)} onChange={() => setApprovalPolicy((current) => current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item])}/><span>{item}</span></label>)}</div>{approvalPolicy.length > 0 && <ol className="approval-stage-order">{approvalPolicy.map((item, index) => <li key={item}><span><b>Stage {index + 1}</b>{item}</span><div><button type="button" className="icon-button" aria-label={`Move ${item} up`} disabled={index === 0} onClick={() => movePolicy(index, -1)}><ArrowUp size={14}/></button><button type="button" className="icon-button" aria-label={`Move ${item} down`} disabled={index === approvalPolicy.length - 1} onClick={() => movePolicy(index, 1)}><ArrowDown size={14}/></button></div></li>)}</ol>}<button className="button primary" onClick={() => void savePolicy()}><Check size={14}/> Save approval process</button></> : <ol className="approval-stage-order">{approvalPolicy.map((item, index) => <li key={item}><span><b>Stage {index + 1}</b>{item}</span></li>)}</ol>}
      </section>}
      {activeSection === 'gradebook' && <div className="grading-tab-panel" role="tabpanel" id="grading-panel-gradebook" aria-labelledby="grading-tab-gradebook"><CourseGradebook role={role} actorName={actorName}/></div>}
    </>}
  </div>
}
