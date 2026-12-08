import { useEffect, useMemo, useState } from 'react'
import { Building2, Plus, Layers3, GraduationCap, BookOpen, X, UserRound, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { academicStructureStorageKey, getAcademicStructure, loadAcademicStructure, persistAcademicStructure, type AcademicStructureData } from './academic-structure'
import './academic-structure.css'
import { tutorAssignmentsStorageKey, type TutorAssignment } from './tutor-assignments'
import type { Role } from '@/types'

type RecordKind = 'unit' | 'department' | 'programme'

export default function AcademicStructurePage({ canManage = true, role, actorName = '' }: { canManage?: boolean; role?: Role; actorName?: string }) {
  const [structure, setStructure] = useState<AcademicStructureData>(() => ({ ...getAcademicStructure(), tutorAssignments: [] }))
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [kind, setKind] = useState<RecordKind | null>(null)
  const [name, setName] = useState('')
  const [unitType, setUnitType] = useState('Faculty')
  const [unitId, setUnitId] = useState('')
  const [parentUnitId, setParentUnitId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [assignments, setAssignments] = useState<TutorAssignment[]>([])
  const [tutorName, setTutorName] = useState('')
  const [assignedProgrammes, setAssignedProgrammes] = useState<string[]>([])
  const dialogRef = useDialogAccessibility(kind !== null, () => setKind(null))
  const selectedUnit = structure.units.find((unit) => unit.id === unitId)
  const departments = useMemo(() => structure.departments, [structure.departments])
  const visibleProgrammes = role === 'Class Tutor' ? structure.programmes.filter((programme) => structure.tutorAssignments.find((item) => item.tutorName.trim().toLowerCase() === actorName.trim().toLowerCase())?.programmes.includes(programme.name)) : structure.programmes
  const visibleDepartmentIds = new Set(visibleProgrammes.map((programme) => programme.departmentId).filter((id): id is string => Boolean(id)))
  const visibleDepartments = role === 'Class Tutor' ? structure.departments.filter((department) => visibleDepartmentIds.has(department.id)) : structure.departments
  const visibleUnitIds = new Set([...visibleProgrammes.map((programme) => programme.unitId), ...visibleDepartments.map((department) => department.unitId)].filter((id): id is string => Boolean(id)))
  const visibleUnits = role === 'Class Tutor' ? structure.units.filter((unit) => visibleUnitIds.has(unit.id)) : structure.units

  useEffect(() => {
    let active = true
    loadAcademicStructure().then((data) => { if (active) { setStructure(data); setAssignments(data.tutorAssignments) } }).catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load academic structure.') }).finally(() => { if (active) setLoading(false) })
    const refresh = (event: StorageEvent) => { if (event.key === academicStructureStorageKey || event.key === tutorAssignmentsStorageKey) loadAcademicStructure().then((data) => { setStructure(data); setAssignments(data.tutorAssignments) }).catch(() => undefined) }
    window.addEventListener('storage', refresh)
    return () => { active = false; window.removeEventListener('storage', refresh) }
  }, [])

  const closeDialog = () => { setKind(null); setName(''); setUnitType('Faculty'); setUnitId(''); setParentUnitId(''); setDepartmentId('') }
  const createRecord = async () => {
    if (!canManage) return
    if (loading || loadError || saving) { toast.error(loadError || 'Wait for the academic structure to finish loading before saving.'); return }
    if (name.trim().length < 2) { toast.error('Enter a name with at least 2 characters'); return }
    const existingNames = kind === 'unit' ? structure.units : kind === 'department' ? structure.departments : structure.programmes
    if (existingNames.some((record) => record.name.trim().toLowerCase() === name.trim().toLowerCase())) { toast.error(`A ${kind} with this name already exists`); return }
    const id = `${kind}-${Date.now()}`
    const next: AcademicStructureData = kind === 'unit'
      ? { ...structure, units: [{ id, name: name.trim(), type: unitType.trim() || 'Academic unit', ...(parentUnitId ? { parentUnitId } : {}) }, ...structure.units] }
      : kind === 'department'
        ? { ...structure, departments: [{ id, name: name.trim(), ...(unitId ? { unitId } : {}) }, ...structure.departments] }
        : { ...structure, programmes: [{ id, name: name.trim(), ...(departmentId ? { departmentId } : {}), ...(!departmentId && unitId ? { unitId } : {}) }, ...structure.programmes] }
    setSaving(true)
    try { const saved = await persistAcademicStructure(next); setStructure(saved); setAssignments(saved.tutorAssignments); closeDialog(); toast.success(`${kind === 'unit' ? 'Organizational unit' : kind === 'department' ? 'Department' : 'Programme'} created`) } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save this record.') } finally { setSaving(false) }
  }

  const openDialog = (recordKind: RecordKind) => { if (loading || loadError || saving) { toast.error(loadError || 'Wait for the academic structure to finish loading first.'); return } setName(''); setUnitId(''); setParentUnitId(''); setDepartmentId(''); setKind(recordKind) }
  const unitName = (id?: string) => structure.units.find((unit) => unit.id === id)?.name ?? 'Institution-wide'
  const parentUnitName = (id?: string) => structure.units.find((unit) => unit.id === id)?.name ?? 'Top-level unit'
  const departmentName = (id?: string) => structure.departments.find((department) => department.id === id)?.name
  const saveAssignment = async () => {
    if (!canManage) return
    if (loading || loadError || saving) { toast.error(loadError || 'Wait for the academic structure to finish loading before saving.'); return }
    const cleanName = tutorName.trim()
    if (cleanName.length < 2 || assignedProgrammes.length === 0) { toast.error('Enter the tutor name and select at least one programme'); return }
    const existing = assignments.find((item) => item.tutorName.trim().toLowerCase() === cleanName.toLowerCase())
    const next = [...assignments.filter((item) => item.tutorName.trim().toLowerCase() !== cleanName.toLowerCase()), { ...existing, tutorName: cleanName, programmes: assignedProgrammes }]
    setSaving(true)
    try { const saved = await persistAcademicStructure({ ...structure, tutorAssignments: next }); setStructure(saved); setAssignments(saved.tutorAssignments); setTutorName(''); setAssignedProgrammes([]); toast.success('Tutor programme assignment saved') } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save assignment.') } finally { setSaving(false) }
  }
  const removeAssignment = async (name: string) => { if (loading || loadError || saving) { toast.error(loadError || 'Wait for the academic structure to finish loading before saving.'); return } const next = assignments.filter((item) => item.tutorName !== name); setSaving(true); try { const saved = await persistAcademicStructure({ ...structure, tutorAssignments: next }); setStructure(saved); setAssignments(saved.tutorAssignments); toast.success('Tutor assignment removed') } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not remove assignment.') } finally { setSaving(false) } }

  return <div className="page academic-structure-page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Academic structure" description={canManage ? 'Set up the organization and programmes used across admissions, student records and academic services.' : 'View the institution’s organizational units, departments and programmes.'} actions={canManage ? <button className="button primary" onClick={() => openDialog('unit')}><Plus size={15}/> Add organizational unit</button> : undefined} />
    {loading && <div className="academic-empty" role="status">Loading academic structure from the institution workspace…</div>}
    {loadError && <div className="academic-empty" role="alert">{loadError} <button className="button secondary small" onClick={() => { setLoading(true); setLoadError(''); loadAcademicStructure().then((data) => { setStructure(data); setAssignments(data.tutorAssignments) }).catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Could not load academic structure.')).finally(() => setLoading(false)) }}>Retry</button></div>}
    <section className="metric-grid academic-structure-metrics">
      <div className="metric-card"><div className="metric-top"><span>Organizational units</span><i className="metric-icon blue"><Building2 size={16}/></i></div><div className="metric-value">{visibleUnits.length}</div><div className="metric-foot"><span>Faculties, colleges, schools or custom units</span></div></div>
      <div className="metric-card"><div className="metric-top"><span>Departments</span><i className="metric-icon purple"><Layers3 size={16}/></i></div><div className="metric-value">{visibleDepartments.length}</div><div className="metric-foot"><span>May belong to an organizational unit</span></div></div>
      <div className="metric-card"><div className="metric-top"><span>Programmes</span><i className="metric-icon green"><GraduationCap size={16}/></i></div><div className="metric-value">{visibleProgrammes.length}</div><div className="metric-foot"><span>{role === 'Class Tutor' ? 'Assigned to your teaching profile' : 'May be attached to a department or unit'}</span></div></div>
    </section>
    <div className="academic-structure-grid">
      <section className="card academic-structure-card"><div className="card-head"><div><h2>Organizational units</h2><p>{role === 'Class Tutor' ? 'Units connected to your assigned programmes.' : 'Create faculties, colleges, schools, institutes or your own unit type.'}</p></div>{canManage && <button className="button secondary small" onClick={() => openDialog('unit')}><Plus size={14}/> Add unit</button>}</div>{visibleUnits.length ? <div className="academic-record-list">{visibleUnits.map((unit) => <div className="academic-record" key={unit.id}><span className="academic-record-icon"><Building2 size={16}/></span><span><b>{unit.name}</b><small>{unit.type} · {parentUnitName(unit.parentUnitId)}</small></span><span className="academic-record-count">{visibleDepartments.filter((department) => department.unitId === unit.id).length} departments · {visibleProgrammes.filter((programme) => programme.unitId === unit.id || (programme.departmentId && visibleDepartments.find((department) => department.id === programme.departmentId)?.unitId === unit.id)).length} programmes</span></div>)}</div> : <div className="academic-empty">{role === 'Class Tutor' ? 'No organizational units are connected to your assigned programmes.' : 'No organizational units yet. Add a faculty, college, school or another unit type. Units are optional.'}</div>}</section>
      <section className="card academic-structure-card"><div className="card-head"><div><h2>Departments</h2><p>{role === 'Class Tutor' ? 'Departments connected to your assigned programmes.' : 'Departments may belong to any organizational unit, or stand alone.'}</p></div>{canManage && <button className="button secondary small" onClick={() => openDialog('department')}><Plus size={14}/> Add department</button>}</div>{visibleDepartments.length ? <div className="academic-record-list">{visibleDepartments.map((department) => <div className="academic-record" key={department.id}><span className="academic-record-icon purple"><Layers3 size={16}/></span><span><b>{department.name}</b><small>{unitName(department.unitId)}</small></span><span className="academic-record-count">{visibleProgrammes.filter((programme) => programme.departmentId === department.id).length} programmes</span></div>)}</div> : <div className="academic-empty">{role === 'Class Tutor' ? 'No departments are connected to your assigned programmes.' : 'No departments yet. You can create one with or without a parent unit.'}</div>}</section>
      <section className="card academic-structure-card academic-programmes-card"><div className="card-head"><div><h2>Programmes</h2><p>{role === 'Class Tutor' ? 'Programmes assigned to your teaching profile.' : 'Programmes can be linked to a department, a unit, or neither.'}</p></div>{canManage && <button className="button secondary small" onClick={() => openDialog('programme')}><Plus size={14}/> Add programme</button>}</div>{visibleProgrammes.length ? <div className="academic-record-list">{visibleProgrammes.map((programme) => <div className="academic-record" key={programme.id}><span className="academic-record-icon green"><BookOpen size={16}/></span><span><b>{programme.name}</b><small>{departmentName(programme.departmentId) ?? unitName(programme.unitId)}</small></span><span className="academic-record-count">Programme</span></div>)}</div> : <div className="academic-empty">{role === 'Class Tutor' ? 'No programmes are assigned to your profile yet. Ask an administrator to configure your teaching assignment.' : 'No programmes yet. Add the programmes applicants can select during admission.'}</div>}</section>
    </div>
    {canManage && <section className="card academic-structure-card tutor-assignments-card"><div className="card-head"><div><h2>Tutor programme assignments</h2><p>Class tutors can access courses, registrations, students and attendance only within these programmes.</p></div><span className="academic-record-icon purple"><UserRound size={16}/></span></div><div className="tutor-assignment-form"><label className="form-label">Tutor name<input value={tutorName} onChange={(event) => setTutorName(event.target.value)} placeholder="Enter the tutor's profile name"/></label><div className="tutor-assignment-programmes"><b>Assigned programmes</b>{structure.programmes.length ? structure.programmes.map((programme) => <label key={programme.id}><input type="checkbox" checked={assignedProgrammes.includes(programme.name)} onChange={() => setAssignedProgrammes((current) => current.includes(programme.name) ? current.filter((item) => item !== programme.name) : [...current, programme.name])}/>{programme.name}</label>) : <small>Create programmes before assigning a tutor.</small>}</div><button className="button primary" onClick={saveAssignment} disabled={saving || loading}><Plus size={14}/> Save assignment</button></div><div className="tutor-assignment-list">{assignments.map((assignment) => <div className="academic-record" key={assignment.tutorName}><span className="academic-record-icon"><UserRound size={16}/></span><span><b>{assignment.tutorName}</b><small>{assignment.programmes.join(' · ')}</small></span><button className="icon-button danger-icon" disabled={saving || loading} aria-label={`Remove ${assignment.tutorName} assignment`} onClick={() => removeAssignment(assignment.tutorName)}><Trash2 size={15}/></button></div>)}{assignments.length === 0 && <div className="academic-empty">No tutor assignments configured.</div>}</div></section>}
    {canManage && kind && <div className="modal-backdrop" onClick={closeDialog}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="academic-record-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="academic-record-title">Add {kind === 'unit' ? 'organizational unit' : kind}</h2><p>{kind === 'unit' ? 'Choose any name and unit type that matches your institution.' : 'Parent relationships are optional and can be configured as needed.'}</p></div><button className="icon-button" onClick={closeDialog} aria-label="Close dialog"><X size={18}/></button></div>
      <label className="form-label">{kind === 'unit' ? 'Unit name' : kind === 'department' ? 'Department name' : 'Programme name'}<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === 'unit' ? 'e.g. School of Public Health' : kind === 'department' ? 'e.g. Department of Nursing' : 'e.g. Public Health'}/></label>
      {kind === 'unit' && <><label className="form-label">Unit type<input list="academic-unit-types" value={unitType} onChange={(event) => setUnitType(event.target.value)} placeholder="Faculty, College, School..."/><datalist id="academic-unit-types">{['Faculty', 'College', 'School', 'Institute', 'Centre'].map((type) => <option key={type} value={type}/>)}</datalist></label><label className="form-label">Parent unit (optional)<select value={parentUnitId} onChange={(event) => setParentUnitId(event.target.value)}><option value="">Top-level unit</option>{structure.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select></label></>}
      {kind === 'department' && <label className="form-label">Parent unit (optional)<select value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">No parent unit</option>{structure.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select></label>}
      {kind === 'programme' && <><label className="form-label">Department (optional)<select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); if (event.target.value) setUnitId('') }}><option value="">No department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label><label className="form-label">Organizational unit (optional)<select value={unitId} disabled={Boolean(departmentId)} onChange={(event) => setUnitId(event.target.value)}><option value="">No unit</option>{structure.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select>{selectedUnit && <small className="academic-parent-note">Programme will be listed under {selectedUnit.name}.</small>}</label></>}
      <div className="modal-actions"><button className="button secondary" onClick={closeDialog}>Cancel</button><button className="button primary" onClick={createRecord} disabled={saving || loading}>Create {kind === 'unit' ? 'unit' : kind}</button></div>
    </section></div>}
  </div>
}
