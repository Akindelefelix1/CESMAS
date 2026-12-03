import { useEffect, useMemo, useState } from 'react'
import { Activity, Check, ChevronLeft, ChevronRight, Download, Edit2, Eye, Filter, Plus, Search, Trash2, Users, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { students as initialStudents } from '@/mocks/data'
import type { Student } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import type { Role } from '@/types'

const pageSize = 5

function Summary({ title, value, icon, tone }: { title: string; value: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div></div>
}

export default function StudentsPage({ role, actorName = '' }: { role?: Role; actorName?: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const editStudentFromNavigation = (location.state as { editStudent?: Student } | null)?.editStudent ?? null
  const [records, setRecords] = useState<Student[]>(initialStudents)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [programme, setProgramme] = useState('All programmes')
  const [selected, setSelected] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(editStudentFromNavigation !== null)
  const [editing, setEditing] = useState<Student | null>(editStudentFromNavigation)
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const [name, setName] = useState(editStudentFromNavigation?.name ?? '')
  const [newProgramme, setNewProgramme] = useState(editStudentFromNavigation?.programme ?? 'Computer Science')
  const [level, setLevel] = useState(editStudentFromNavigation?.level ?? '100 Level')

  useEffect(() => {
    if (editStudentFromNavigation) navigate(location.pathname, { replace: true, state: null })
  }, [editStudentFromNavigation, location.key, location.pathname, location.state, navigate])

  const assignedProgrammes = useMemo(() => role === 'Class Tutor' ? getAssignedProgrammes(actorName) : [], [role, actorName])
  const scopedRecords = useMemo(() => role === 'Class Tutor' ? records.filter((student) => assignedProgrammes.includes(student.programme)) : records, [role, records, assignedProgrammes])
  const filtered = useMemo(() => scopedRecords.filter((student) =>
    `${student.name} ${student.id} ${student.programme}`.toLowerCase().includes(query.trim().toLowerCase())
    && (status === 'All statuses' || student.status === status)
    && (programme === 'All programmes' || student.programme === programme)), [scopedRecords, query, status, programme])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)
  const selectedOnPage = visible.filter((student) => selected.includes(student.id)).length

  const exportCsv = () => {
    const rows = [['Student ID', 'Name', 'Programme', 'Level', 'Status', 'Outstanding'], ...filtered.map((student) => [student.id, student.name, student.programme, student.level, student.status, String(student.balance)])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'students.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Student list downloaded')
  }

  const openCreate = () => { setEditing(null); setName(''); setNewProgramme('Computer Science'); setLevel('100 Level'); setDialogOpen(true) }
  const openEdit = (student: Student) => { setEditing(student); setName(student.name); setNewProgramme(student.programme); setLevel(student.level); setDialogOpen(true) }
  const createStudent = () => {
    if (name.trim().length < 3) { toast.error('Enter a valid student name'); return }
    if (editing) {
      setRecords((current) => current.map((student) => student.id === editing.id ? { ...student, name: name.trim(), programme: newProgramme, level } : student))
      toast.success('Student record updated')
    } else {
      const record: Student = { id: `CHU/26/${String(Date.now()).slice(-4)}`, name: name.trim(), programme: newProgramme, level, status: 'Active', balance: 0 }
      setRecords((current) => [record, ...current]); setQuery(''); setStatus('All statuses'); setProgramme('All programmes')
      toast.success('Student record created in this demo')
    }
    setPage(1); setName(''); setEditing(null); setDialogOpen(false)
  }

  return <div className="page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Students" description={role === 'Class Tutor' ? `Students in your assigned programmes: ${assignedProgrammes.join(', ') || 'No programme assigned'}.` : 'Manage student records, academic status and enrolment.'} actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button>{role !== 'Class Tutor' && <button className="button primary" onClick={openCreate}><Plus size={16}/> Add student</button>}</>} />
    <section className="student-summary">
      <Summary title="Total students" value={role === 'Class Tutor' ? String(scopedRecords.length) : '18,426'} icon={<Users size={17}/>} tone="blue" />
      <Summary title="Active" value={role === 'Class Tutor' ? String(scopedRecords.filter((student) => student.status === 'Active').length) : '17,982'} icon={<Check size={17}/>} tone="green" />
      <Summary title="Pending clearance" value={role === 'Class Tutor' ? String(scopedRecords.filter((student) => student.status === 'Pending').length) : '284'} icon={<Activity size={17}/>} tone="amber" />
    </section>
    <section className="card directory">
      <div className="directory-head"><div><h2>Student directory</h2><p>Showing sample records. Search, filter and manage students.</p></div><span className="badge neutral">{filtered.length} records</span></div>
      <div className="directory-controls">
        <label className="searchbox directory-search"><Search size={16}/><input aria-label="Search students" placeholder="Search by name, ID or programme" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setSelected([]) }}/></label>
        <select className="select-small" aria-label="Filter students by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelected([]) }}><option>All statuses</option><option>Active</option><option>Pending</option><option>On leave</option></select>
        <select className="select-small" aria-label="Filter students by programme" value={programme} onChange={(event) => { setProgramme(event.target.value); setPage(1); setSelected([]) }}><option>All programmes</option>{[...new Set(records.map((student) => student.programme))].sort().map((item) => <option key={item}>{item}</option>)}</select>
        <button className="button secondary" onClick={() => { setQuery(''); setStatus('All statuses'); setProgramme('All programmes'); setPage(1); setSelected([]) }}><Filter size={15}/> Clear</button>
      </div>
      {selected.length > 0 && <div className="selection-notice" role="status">{selected.length} student{selected.length === 1 ? '' : 's'} selected<button className="text-link" onClick={() => { if (window.confirm(`Delete ${selected.length} selected student records?`)) { setRecords((current) => current.filter((student) => !selected.includes(student.id))); setSelected([]); setPage(1); toast.success('Selected student records deleted') } }}>Delete selected <Trash2 size={13}/></button><button className="text-link" onClick={() => { setSelected([]); toast.info('Selection cleared') }}>Clear selection <X size={13}/></button></div>}
      <div className="table-scroll"><table><thead><tr>{role !== 'Class Tutor' && <th><input type="checkbox" aria-label="Select students on this page" checked={visible.length > 0 && selectedOnPage === visible.length} onChange={(event) => setSelected((current) => event.target.checked ? [...new Set([...current, ...visible.map((student) => student.id)])] : current.filter((id) => !visible.some((student) => student.id === id)))}/></th>}<th>STUDENT</th><th>PROGRAMME</th><th>LEVEL</th><th>STATUS</th><th>OUTSTANDING</th>{role !== 'Class Tutor' && <th> </th>}</tr></thead><tbody>{visible.map((student) => <tr key={student.id}>{role !== 'Class Tutor' && <td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selected.includes(student.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))}/></td>}<td><b>{student.name}</b><small>{student.id}</small></td><td>{student.programme}</td><td>{student.level}</td><td><span className={`badge ${student.status === 'Active' ? 'success' : student.status === 'Pending' ? 'pending' : 'neutral'}`}>{student.status}</span></td><td className="amount">{student.balance ? `₦${student.balance.toLocaleString('en-NG')}` : '—'}</td>{role !== 'Class Tutor' && <td><div className="row-actions"><button className="icon-button" aria-label={`View ${student.name} record`} onClick={() => navigate(`/students/${student.id.replaceAll('/', '-')}`, { state: { student } })}><Eye size={15}/></button><button className="icon-button" aria-label={`Edit ${student.name} record`} onClick={() => openEdit(student)}><Edit2 size={15}/></button><button className="icon-button danger-icon" aria-label={`Delete ${student.name} record`} onClick={() => { if (window.confirm(`Delete ${student.name}'s student record?`)) { setRecords((current) => current.filter((item) => item.id !== student.id)); setSelected((current) => current.filter((id) => id !== student.id)); setPage(1); toast.success('Student record deleted') } }}><Trash2 size={15}/></button></div></td>}</tr>)}</tbody></table>{visible.length === 0 && <div className="empty">{role === 'Class Tutor' && !assignedProgrammes.length ? 'No programmes are assigned to your profile yet.' : 'No students match these filters.'}</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} sample records</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => setDialogOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="student-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="student-dialog-title">{editing ? 'Edit student' : 'Add student'}</h2><p>{editing ? 'Update this local student record.' : 'This creates a local sample record; no SIS is connected.'}</p></div><button className="icon-button" onClick={() => setDialogOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Full name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label><label className="form-label">Programme<select value={newProgramme} onChange={(event) => setNewProgramme(event.target.value)}>{['Computer Science', 'Business Administration', 'Nursing Science', 'Economics', 'Mass Communication', 'Electrical Engineering'].map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Academic level<select value={level} onChange={(event) => setLevel(event.target.value)}>{['100 Level', '200 Level', '300 Level', '400 Level', '500 Level'].map((item) => <option key={item}>{item}</option>)}</select></label><div className="modal-actions"><button className="button secondary" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button primary" onClick={createStudent}>{editing ? 'Save changes' : 'Create student'}</button></div></section></div>}
  </div>
}
