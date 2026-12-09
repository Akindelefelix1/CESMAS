import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Check, ChevronLeft, ChevronRight, Download, Edit2, Eye, Filter, Plus, Search, Trash2, Users, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import type { StudentRecord } from './students-api'
import { loadStudents, removeStudent, removeStudents, saveStudent } from './students-api'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import type { Role } from '@/types'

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
  const [permissions, setPermissions] = useState({ canManage: false, canExport: false })
  const [programmes, setProgrammes] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [programme, setProgramme] = useState('All programmes')
  const [selected, setSelected] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const requestVersion = useRef(0)
  const [dialogOpen, setDialogOpen] = useState(editStudentFromNavigation !== null)
  const [editing, setEditing] = useState<StudentRecord | null>(editStudentFromNavigation)
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const [name, setName] = useState(editStudentFromNavigation?.name ?? '')
  const [email, setEmail] = useState(editStudentFromNavigation?.email ?? '')
  const [newProgramme, setNewProgramme] = useState(editStudentFromNavigation?.programme ?? '')
  const [level, setLevel] = useState(editStudentFromNavigation?.level ?? '100 Level')

  const refresh = useCallback(async () => {
    const requestVersionForCall = ++requestVersion.current
    try {
      const result = await loadStudents({ search: query, status, programme, page, pageSize })
      if (requestVersionForCall !== requestVersion.current) return
      setRecords(result.students); setTotal(result.total); setTotalPages(Math.max(1, result.totalPages)); setSummary(result.summary); setProgrammes(result.programmes); setPermissions(result.permissions ?? { canManage: false, canExport: false })
      setSelected((current) => current.filter((id) => result.students.some((student) => student.id === id)))
    } catch (error) { if (requestVersionForCall === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not load students.') }
    finally { if (requestVersionForCall === requestVersion.current) setLoading(false) }
  }, [query, status, programme, page])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (editStudentFromNavigation) navigate(location.pathname, { replace: true, state: null })
  }, [editStudentFromNavigation, location.key, location.pathname, location.state, navigate])

  const openCreate = () => { setEditing(null); setName(''); setEmail(''); setNewProgramme(programmes[0] ?? ''); setLevel('100 Level'); setDialogOpen(true) }
  const openEdit = (student: StudentRecord) => { setEditing(student); setName(student.name); setEmail(student.email); setNewProgramme(student.programme); setLevel(student.level); setDialogOpen(true) }

  const submitStudent = async () => {
    if (name.trim().length < 3) { toast.error('Enter a valid student name'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error('Enter a valid student email address'); return }
    if (!newProgramme) { toast.error('Add a programme to the academic structure before creating a student'); return }
    setSaving(true)
    try {
      await saveStudent({ name: name.trim(), email: email.trim(), programme: newProgramme, level }, editing?.id)
      toast.success(editing ? 'Student record updated' : 'Student record created')
      setDialogOpen(false); setEditing(null)
      if (editing) { setLoading(true); setLoadError(''); await refresh() }
      else {
        setPage(1); setQuery(''); setStatus('All statuses'); setProgramme('All programmes'); setSelected([]); setLoading(true); setLoadError('')
        const version = ++requestVersion.current
        try {
          const result = await loadStudents({ search: '', status: 'All statuses', programme: 'All programmes', page: 1, pageSize })
          if (version === requestVersion.current) { setRecords(result.students); setTotal(result.total); setTotalPages(Math.max(1, result.totalPages)); setSummary(result.summary); setProgrammes(result.programmes); setPermissions(result.permissions ?? { canManage: false, canExport: false }) }
        } catch (error) { if (version === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not reload students.') }
        finally { if (version === requestVersion.current) setLoading(false) }
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save student') }
    finally { setSaving(false) }
  }

  const exportCsv = () => {
    const rows = [['Student ID', 'Name', 'Email', 'Programme', 'Level', 'Status', 'Outstanding'], ...records.map((student) => [student.id, student.name, student.email, student.programme, student.level, student.status, student.balance === null ? '' : String(student.balance)])]
    const csv = rows.map((row) => row.map((cell) => { const safe = /^[\t\r ]*[=+@-]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'students-page.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Current student page downloaded')
  }

  const visible = records
  const selectedOnPage = visible.filter((student) => selected.includes(student.id)).length
  const deleteOne = async (student: StudentRecord) => {
    if (!window.confirm(`Delete ${student.name}'s student record?`)) return
    try { await removeStudent(student.id); toast.success('Student record deleted'); setSelected((current) => current.filter((id) => id !== student.id)); setLoading(true); setLoadError(''); if (records.length === 1 && page > 1) setPage(page - 1); else await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete student') }
  }
  const deleteSelected = async () => {
    if (!window.confirm(`Delete ${selected.length} selected student records?`)) return
    try { await removeStudents(selected); toast.success('Selected student records deleted'); setSelected([]); setLoading(true); setLoadError(''); if (selected.length >= records.length && page > 1) setPage((current) => current - 1); else await refresh() }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not delete selected students') }
  }

  return <div className="page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Students" description="Manage student records, academic status and enrolment." actions={<>{permissions.canExport && <button className="button secondary" onClick={exportCsv} disabled={!records.length}><Download size={15}/> Export page</button>}{permissions.canManage && <button className="button primary" onClick={openCreate}><Plus size={16}/> Add student</button>}</>} />
    <section className="student-summary"><Summary title="Total students" value={summary.total.toLocaleString()} icon={<Users size={17}/>} tone="blue"/><Summary title="Active" value={summary.active.toLocaleString()} icon={<Check size={17}/>} tone="green"/><Summary title="Pending clearance" value={summary.pending.toLocaleString()} icon={<Activity size={17}/>} tone="amber"/></section>
    <section className="card directory">
      <div className="directory-head"><div><h2>Student directory</h2><p>Search and manage records saved for your institution.</p></div><span className="badge neutral">{total.toLocaleString()} records</span></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search students" placeholder="Search name, email, ID or programme" value={query} onChange={(event) => { setLoading(true); setLoadError(''); setQuery(event.target.value); setPage(1); setSelected([]) }}/></label><select className="select-small" aria-label="Filter students by status" value={status} onChange={(event) => { setLoading(true); setLoadError(''); setStatus(event.target.value); setPage(1); setSelected([]) }}><option>All statuses</option><option>Active</option><option>Pending</option><option>On leave</option></select><select className="select-small" aria-label="Filter students by programme" value={programme} onChange={(event) => { setLoading(true); setLoadError(''); setProgramme(event.target.value); setPage(1); setSelected([]) }}><option>All programmes</option>{programmes.map((item) => <option key={item}>{item}</option>)}</select><button className="button secondary" onClick={() => { const unchanged = !query && status === 'All statuses' && programme === 'All programmes' && page === 1; setLoading(true); setLoadError(''); setQuery(''); setStatus('All statuses'); setProgramme('All programmes'); setPage(1); setSelected([]); if (unchanged) void refresh() }}><Filter size={15}/> Clear</button></div>
      {selected.length > 0 && permissions.canManage && <div className="selection-notice" role="status">{selected.length} student{selected.length === 1 ? '' : 's'} selected<button className="text-link" onClick={() => void deleteSelected()}>Delete selected <Trash2 size={13}/></button><button className="text-link" onClick={() => setSelected([])}>Clear selection <X size={13}/></button></div>}
    <div className="table-scroll"><table><thead><tr>{permissions.canManage && <th><input type="checkbox" aria-label="Select students on this page" checked={visible.length > 0 && selectedOnPage === visible.length} onChange={(event) => setSelected((current) => event.target.checked ? [...new Set([...current, ...visible.map((student) => student.id)])] : current.filter((id) => !visible.some((student) => student.id === id)))}/></th>}<th>STUDENT</th><th>EMAIL</th><th>PROGRAMME</th><th>LEVEL</th><th>STATUS</th><th>OUTSTANDING</th><th>ACTION</th></tr></thead><tbody>{visible.map((student) => <tr key={student.id}>{permissions.canManage && <td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selected.includes(student.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))}/></td>}<td><b>{student.name}</b><small>{student.id}</small></td><td>{student.email}</td><td>{student.programme}</td><td>{student.level}</td><td><span className={`badge ${student.status === 'Active' ? 'success' : student.status === 'Pending' ? 'pending' : 'neutral'}`}>{student.status}</span></td><td className="amount">{student.balance === null ? '—' : `₦${student.balance.toLocaleString('en-NG')}`}</td><td><div className="row-actions"><button className="icon-button" aria-label={`View ${student.name} profile`} onClick={() => navigate(`/students/${encodeURIComponent(student.id)}`)}><Eye size={15}/></button>{permissions.canManage && <><button className="icon-button" aria-label={`Edit ${student.name} record`} onClick={() => openEdit(student)}><Edit2 size={15}/></button><button className="icon-button danger-icon" aria-label={`Delete ${student.name} record`} onClick={() => void deleteOne(student)}><Trash2 size={15}/></button></>}</div></td></tr>)}</tbody></table>{loading ? <div className="empty">Loading student records…</div> : loadError ? <div className="empty" role="alert">{loadError}<button className="text-link" onClick={() => { setLoading(true); setLoadError(''); void refresh() }}>Retry</button></div> : visible.length === 0 && <div className="empty">No students match these filters.</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total}</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)) }}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= totalPages || loading} onClick={() => { setLoading(true); setPage((current) => Math.min(totalPages, current + 1)) }}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => setDialogOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="student-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="student-dialog-title">{editing ? 'Edit student' : 'Add student'}</h2><p>{editing ? 'Update this saved student record.' : 'Create a student record in your institution.'}</p></div><button className="icon-button" onClick={() => setDialogOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Full name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke" required maxLength={120}/></label><label className="form-label">Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="student@example.edu" required maxLength={254}/></label><label className="form-label">Programme<select value={newProgramme} onChange={(event) => setNewProgramme(event.target.value)} required><option value="" disabled>Select programme</option>{programmes.map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Academic level<select value={level} onChange={(event) => setLevel(event.target.value)}>{levels.map((item) => <option key={item}>{item}</option>)}</select></label><div className="modal-actions"><button className="button secondary" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</button><button className="button primary" onClick={() => void submitStudent()} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create student'}</button></div></section></div>}
  </div>
}
