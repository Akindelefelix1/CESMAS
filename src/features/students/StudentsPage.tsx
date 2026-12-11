import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Check, ChevronLeft, ChevronRight, Download, Edit2, Ellipsis, Eye, Filter, Plus, Search, Users, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import type { StudentProgrammeOption, StudentRecord } from './students-api'
import { loadStudents, saveStudent } from './students-api'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog from '@/shared/ActionDialog'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import type { Role } from '@/types'
import './students-page.css'
import { StudentProfileChangeReview } from './StudentProfileChangeReview'

const pageSize = 10
const levels = ['100 Level', '200 Level', '300 Level', '400 Level', '500 Level', '600 Level', 'Postgraduate']

function Summary({ title, value, icon, tone }: { title: string; value: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div></div>
}

export default function StudentsPage(_props: { role?: Role; actorName?: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const editStudentFromNavigation = (location.state as { editStudent?: StudentRecord } | null)?.editStudent ?? null
  const [records, setRecords] = useState<StudentRecord[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [summary, setSummary] = useState({ total: 0, active: 0, pending: 0 })
  const [permissions, setPermissions] = useState<{ canManage: boolean; canExport: boolean; canReviewProfileChanges?: boolean }>({ canManage: false, canExport: false, canReviewProfileChanges: false })
  const [programmes, setProgrammes] = useState<string[]>([])
  const [programmeOptions, setProgrammeOptions] = useState<StudentProgrammeOption[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [programme, setProgramme] = useState('All programmes')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionStudent, setActionStudent] = useState<StudentRecord | null>(null)
  const requestVersion = useRef(0)
  const [dialogOpen, setDialogOpen] = useState(editStudentFromNavigation !== null)
  const [editing, setEditing] = useState<StudentRecord | null>(editStudentFromNavigation)
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const [name, setName] = useState(editStudentFromNavigation?.name ?? '')
  const [email, setEmail] = useState(editStudentFromNavigation?.email ?? '')
  const [newProgramme, setNewProgramme] = useState(editStudentFromNavigation?.programme ?? '')
  const [level, setLevel] = useState(editStudentFromNavigation?.level ?? '100 Level')
  const [studentStatus, setStudentStatus] = useState<StudentRecord['status']>(editStudentFromNavigation?.status ?? 'Pending')

  const refresh = useCallback(async () => {
    const requestVersionForCall = ++requestVersion.current
    try {
      const result = await loadStudents({ search: query, status, programme, page, pageSize })
      if (requestVersionForCall !== requestVersion.current) return
      setRecords(result.students); setTotal(result.total); setTotalPages(Math.max(1, result.totalPages)); setSummary(result.summary); setProgrammes(result.programmes); setProgrammeOptions(result.programmeOptions ?? result.programmes.map((name) => ({ name, type: 'Academic' }))); setPermissions(result.permissions ?? { canManage: false, canExport: false, canReviewProfileChanges: false })
    } catch (error) { if (requestVersionForCall === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not load students.') }
    finally { if (requestVersionForCall === requestVersion.current) setLoading(false) }
  }, [query, status, programme, page])
  const selectedProgramme = programmeOptions.find((item) => item.name === newProgramme)
  const isProfessionalProgramme = selectedProgramme?.type === 'Professional' || Boolean(editing && editing.programme === newProgramme && editing.level === null)

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (editStudentFromNavigation) navigate(location.pathname, { replace: true, state: null })
  }, [editStudentFromNavigation, location.key, location.pathname, location.state, navigate])

  const openCreate = () => { setEditing(null); setName(''); setEmail(''); setNewProgramme(programmes[0] ?? ''); setLevel('100 Level'); setStudentStatus('Pending'); setDialogOpen(true) }
  const openEdit = (student: StudentRecord) => { setEditing(student); setName(student.name); setEmail(student.email); setNewProgramme(student.programme); setLevel(student.level ?? '100 Level'); setStudentStatus(student.status); setDialogOpen(true) }

  const submitStudent = async () => {
    if (name.trim().length < 3) { toast.error('Enter a valid student name'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error('Enter a valid student email address'); return }
    if (!newProgramme) { toast.error('Add a programme to the academic structure before creating a student'); return }
    setSaving(true)
    try {
      await saveStudent({ name: name.trim(), email: email.trim(), programme: newProgramme, level: isProfessionalProgramme ? null : level, ...(editing ? { status: studentStatus } : {}) }, editing?.id)
      toast.success(editing ? 'Student record updated' : 'Student record created')
      setDialogOpen(false); setEditing(null)
      if (editing) { setLoading(true); setLoadError(''); await refresh() }
      else {
        setPage(1); setQuery(''); setStatus('All statuses'); setProgramme('All programmes'); setLoading(true); setLoadError('')
        const version = ++requestVersion.current
        try {
          const result = await loadStudents({ search: '', status: 'All statuses', programme: 'All programmes', page: 1, pageSize })
          if (version === requestVersion.current) { setRecords(result.students); setTotal(result.total); setTotalPages(Math.max(1, result.totalPages)); setSummary(result.summary); setProgrammes(result.programmes); setProgrammeOptions(result.programmeOptions ?? result.programmes.map((name) => ({ name, type: 'Academic' }))); setPermissions(result.permissions ?? { canManage: false, canExport: false, canReviewProfileChanges: false }) }
        } catch (error) { if (version === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not reload students.') }
        finally { if (version === requestVersion.current) setLoading(false) }
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save student') }
    finally { setSaving(false) }
  }

  const exportCsv = () => {
    const rows = [['Student ID', 'Name', 'Email', 'Programme', 'Level', 'Status', 'Outstanding'], ...records.map((student) => [student.id, student.name, student.email, student.programme, student.level ?? 'Professional programme', student.status, student.balance === null ? '' : String(student.balance)])]
    const csv = rows.map((row) => row.map((cell) => { const safe = /^[\t\r ]*[=+@-]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'students-page.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Current student page downloaded')
  }

  const visible = records
  return <div className="page" aria-busy={loading}><ActionDialog open={Boolean(actionStudent)} title={actionStudent ? 'Student actions' : 'Student actions'} description={actionStudent ? `${actionStudent.name} · ${actionStudent.programme} · ${actionStudent.level ?? 'Professional programme'}` : undefined} onClose={() => setActionStudent(null)} actions={actionStudent ? [{ label: 'View student profile', icon: <Eye size={15}/>, onSelect: () => navigate(`/students/${encodeURIComponent(actionStudent.id)}`) }, ...(permissions.canManage ? [{ label: 'Edit student record', icon: <Edit2 size={15}/>, onSelect: () => openEdit(actionStudent) }] : [])] : []}/>
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Students" description="Manage student records, academic status and enrolment." actions={<>{permissions.canExport && <button className="button secondary" onClick={exportCsv} disabled={!records.length}><Download size={15}/> Export page</button>}{permissions.canManage && <button className="button primary" onClick={openCreate}><Plus size={16}/> Add student</button>}</>} />
    {permissions.canReviewProfileChanges && <StudentProfileChangeReview/>}
    <section className="student-summary"><Summary title="Total students" value={summary.total.toLocaleString()} icon={<Users size={17}/>} tone="blue"/><Summary title="Active" value={summary.active.toLocaleString()} icon={<Check size={17}/>} tone="green"/><Summary title="Pending clearance" value={summary.pending.toLocaleString()} icon={<Activity size={17}/>} tone="amber"/></section>
    <section className="card directory">
      <div className="directory-head"><div><h2>Student directory</h2><p>Search and manage records saved for your institution.</p></div><span className="badge neutral">{total.toLocaleString()} records</span></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search students" placeholder="Search name, email, ID or programme" value={query} onChange={(event) => { setLoading(true); setLoadError(''); setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter students by status" value={status} onChange={(event) => { setLoading(true); setLoadError(''); setStatus(event.target.value); setPage(1) }}><option>All statuses</option><option>Active</option><option>Pending</option><option>On leave</option></select><select className="select-small" aria-label="Filter students by programme" value={programme} onChange={(event) => { setLoading(true); setLoadError(''); setProgramme(event.target.value); setPage(1) }}><option>All programmes</option>{programmes.map((item) => <option key={item}>{item}</option>)}</select><button className="button secondary" onClick={() => { const unchanged = !query && status === 'All statuses' && programme === 'All programmes' && page === 1; setLoading(true); setLoadError(''); setQuery(''); setStatus('All statuses'); setProgramme('All programmes'); setPage(1); if (unchanged) void refresh() }}><Filter size={15}/> Clear</button></div>
    <div className="table-scroll"><table className="student-directory-table"><thead><tr><th>STUDENT</th><th>EMAIL</th><th>PROGRAMME</th><th>LEVEL</th><th>STATUS</th><th>OUTSTANDING</th><th>ACTION</th></tr></thead><tbody>{visible.map((student) => <tr key={student.id}><td><b>{student.name}</b><small>{student.id}</small></td><td>{student.email}</td><td>{student.programme}</td><td>{student.level ?? 'Professional programme'}</td><td><span className={`badge ${student.status === 'Active' ? 'success' : student.status === 'Pending' ? 'pending' : 'neutral'}`}>{student.status}</span></td><td className="amount">{student.balance === null ? '—' : `₦${student.balance.toLocaleString('en-NG')}`}</td><td><button className="button secondary small" aria-label={`Actions for ${student.name}`} onClick={() => setActionStudent(student)}><Ellipsis size={14}/> Actions</button></td></tr>)}</tbody></table>{loading ? <div className="empty">Loading student records…</div> : loadError ? <div className="empty" role="alert">{loadError}<button className="text-link" onClick={() => { setLoading(true); setLoadError(''); void refresh() }}>Retry</button></div> : visible.length === 0 && <div className="empty">No students match these filters.</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total}</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)) }}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((current) => Math.min(totalPages, current + 1)) }}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => setDialogOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="student-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="student-dialog-title">{editing ? 'Edit student' : 'Add student'}</h2><p>{editing ? 'Update this saved student record.' : 'Create a student record in your institution.'}</p></div><button className="icon-button" onClick={() => setDialogOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Full name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke" required maxLength={120}/></label><label className="form-label">Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="student@example.edu" required maxLength={254}/></label><label className="form-label">Programme<select value={newProgramme} onChange={(event) => { setNewProgramme(event.target.value); setLevel('100 Level') }} required><option value="" disabled>Select programme</option>{programmes.map((item) => <option key={item}>{item}</option>)}</select></label>{isProfessionalProgramme ? <div className="form-label"><span>Programme duration</span><div className="registration-course-duration-note">{selectedProgramme?.durationValue} {selectedProgramme?.durationUnit?.toLowerCase()} · student has no academic level</div></div> : <label className="form-label">Academic level<select value={level} onChange={(event) => setLevel(event.target.value)} required>{levels.map((item) => <option key={item}>{item}</option>)}</select></label>}{editing && <label className="form-label">Student status<select value={studentStatus} onChange={(event) => setStudentStatus(event.target.value as StudentRecord['status'])}><option>Pending</option><option>Active</option><option>On leave</option></select></label>}<div className="modal-actions"><button className="button secondary" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</button><button className="button primary" onClick={() => void submitStudent()} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create student'}</button></div></section></div>}
  </div>
}
