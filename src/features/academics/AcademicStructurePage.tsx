import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BookOpen, Building2, ChevronDown, ChevronRight, Ellipsis, GraduationCap, Layers3, Pencil, Plus, Trash2, UserRound, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog from '@/shared/ActionDialog'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import type { Role } from '@/types'
import { academicStructureStorageKey, getAcademicStructure, loadAcademicStructure, persistAcademicStructure, type AcademicDepartment, type AcademicProgramme, type AcademicStructureData, type AcademicUnit } from './academic-structure'
import { tutorAssignmentsStorageKey, type TutorAssignment } from './tutor-assignments'
import { getSignedInMemberId, inviteInstitutionMember, loadInstitutionDirectory, type InstitutionMember } from '@/features/auth/institution-members'
import './academic-structure.css'

type RecordKind = 'unit' | 'department' | 'programme'
type AcademicRecord = AcademicUnit | AcademicDepartment | AcademicProgramme

export default function AcademicStructurePage({ canManage = true, role }: { canManage?: boolean; role?: Role; actorName?: string }) {
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const [structure, setStructure] = useState<AcademicStructureData>(getAcademicStructure)
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(() => new Set())
  const [actionRecord, setActionRecord] = useState<{ kind: RecordKind; record: AcademicRecord } | null>(null)
  const [assignments, setAssignments] = useState<TutorAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [kind, setKind] = useState<RecordKind | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [unitType, setUnitType] = useState('Faculty')
  const [unitId, setUnitId] = useState('')
  const [parentUnitId, setParentUnitId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [programmeType, setProgrammeType] = useState<'Academic' | 'Professional'>('Academic')
  const [programmeDuration, setProgrammeDuration] = useState('12')
  const [programmeDurationUnit, setProgrammeDurationUnit] = useState<'Weeks' | 'Months'>('Weeks')
  const [tutorUserId, setTutorUserId] = useState('')
  const [tutorMembers, setTutorMembers] = useState<InstitutionMember[]>([])
  const [tutorSearch, setTutorSearch] = useState('')
  const [tutorMembersLoading, setTutorMembersLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitingTutor, setInvitingTutor] = useState(false)
  const [assignedProgrammes, setAssignedProgrammes] = useState<string[]>([])
  const dialogRef = useDialogAccessibility(kind !== null, () => closeDialog())

  const ownAssignment = structure.tutorAssignments.find((item) => item.tutorUserId === getSignedInMemberId())
  const filteredTutorMembers = tutorMembers.filter((member) => `${member.name} ${member.email} ${member.role}`.toLowerCase().includes(tutorSearch.trim().toLowerCase()))
  const selectedTutorMember = tutorMembers.find((member) => member.id === tutorUserId)
  const selectableTutorMembers = selectedTutorMember && !filteredTutorMembers.some((member) => member.id === selectedTutorMember.id) ? [selectedTutorMember, ...filteredTutorMembers] : filteredTutorMembers
  const visibleProgrammes = role === 'Class Tutor'
    ? structure.programmes.filter((programme) => ownAssignment?.programmes.includes(programme.name))
    : structure.programmes
  const visibleDepartmentIds = new Set(visibleProgrammes.map((programme) => programme.departmentId).filter((id): id is string => Boolean(id)))
  const visibleDepartments = role === 'Class Tutor'
    ? structure.departments.filter((department) => visibleDepartmentIds.has(department.id))
    : structure.departments
  const visibleUnitIds = useMemo(() => {
    const ids = new Set<string>()
    if (role !== 'Class Tutor') return new Set(structure.units.map((unit) => unit.id))
    for (const id of [...visibleProgrammes.map((programme) => programme.unitId), ...visibleDepartments.map((department) => department.unitId)]) {
      let unit = structure.units.find((item) => item.id === id)
      while (unit && !ids.has(unit.id)) {
        ids.add(unit.id)
        unit = structure.units.find((item) => item.id === unit?.parentUnitId)
      }
    }
    return ids
  }, [role, structure.units, visibleProgrammes, visibleDepartments])
  const visibleUnits = structure.units.filter((unit) => visibleUnitIds.has(unit.id))
  const departments = useMemo(() => structure.departments, [structure.departments])
  const unitOptions = useMemo(() => {
    if (kind !== 'unit' || !editingId) return structure.units
    const excluded = new Set([editingId])
    let changed = true
    while (changed) {
      changed = false
      for (const unit of structure.units) if (unit.parentUnitId && excluded.has(unit.parentUnitId) && !excluded.has(unit.id)) { excluded.add(unit.id); changed = true }
    }
    return structure.units.filter((unit) => !excluded.has(unit.id))
  }, [editingId, kind, structure.units])
  const selectedUnit = structure.units.find((unit) => unit.id === unitId)
  const toggleNode = (id: string) => setCollapsedNodes((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const scrollToSection = (id: string) => (id === 'academic-tutor-assignments' ? document.querySelector('.tutor-assignments-card') : document.getElementById(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  useEffect(() => {
    let active = true
    const apply = (data: AcademicStructureData) => { setStructure(data); setAssignments(data.tutorAssignments) }
    loadAcademicStructure().then((data) => { if (active) { apply(data); setLoadError('') } })
      .catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load academic structure.') })
      .finally(() => { if (active) setLoading(false) })
    if (canManage) void (async () => {
      try {
        const firstPage = await loadInstitutionDirectory({ page: 1, pageSize: 100, search: '', invitationPage: 1 })
        const members = [...firstPage.members]
        for (let page = 2; page <= (firstPage.totalPages ?? 1); page += 1) {
          members.push(...(await loadInstitutionDirectory({ page, pageSize: 100, search: '', invitationPage: 1 })).members)
        }
        if (active) setTutorMembers(members.filter((member) => member.active && !['Student', 'Applicant', 'Parent / Sponsor', 'Alumnus'].includes(member.role)))
      } catch (error) { if (active) toast.error(error instanceof Error ? error.message : 'Could not load institution staff.') }
      finally { if (active) setTutorMembersLoading(false) }
    })()
    const refresh = (event: StorageEvent) => {
      if (event.key !== academicStructureStorageKey && event.key !== tutorAssignmentsStorageKey && event.key !== null) return
      const data = getAcademicStructure()
      apply(data)
    }
    window.addEventListener('storage', refresh)
    return () => { active = false; window.removeEventListener('storage', refresh) }
  }, [canManage])

  function closeDialog() {
    setKind(null)
    setEditingId(null)
    setName('')
    setUnitType('Faculty')
    setUnitId('')
    setParentUnitId('')
    setDepartmentId('')
    setProgrammeType('Academic')
    setProgrammeDuration('12')
    setProgrammeDurationUnit('Weeks')
  }

  function openDialog(recordKind: RecordKind, record?: AcademicRecord) {
    if (!canManage) return
    if (loading || loadError || saving) { toast.error(loadError || 'Wait for academic structure to finish loading first.'); return }
    setKind(recordKind)
    setEditingId(record?.id ?? null)
    setName(record?.name ?? '')
    setUnitType(recordKind === 'unit' && record && 'type' in record ? record.type : 'Faculty')
    setParentUnitId(recordKind === 'unit' && record && 'parentUnitId' in record ? record.parentUnitId ?? '' : '')
    setUnitId(recordKind !== 'unit' && record && 'unitId' in record ? record.unitId ?? '' : '')
    setDepartmentId(recordKind === 'programme' && record && 'departmentId' in record ? record.departmentId ?? '' : '')
    const programme = recordKind === 'programme' && record && 'name' in record ? record as AcademicProgramme : undefined
    setProgrammeType(programme?.type === 'Professional' ? 'Professional' : 'Academic')
    setProgrammeDuration(String(programme?.durationValue ?? 12))
    setProgrammeDurationUnit(programme?.durationUnit === 'Months' ? 'Months' : 'Weeks')
  }

  async function saveRecord() {
    if (!kind || !canManage || loading || loadError || saving) return
    const cleanName = name.trim()
    if (cleanName.length < 2) { toast.error('Enter a name with at least 2 characters.'); return }
    const parsedDuration = Number(programmeDuration)
    if (kind === 'programme' && programmeType === 'Professional' && (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 120)) { toast.error('Set a professional programme duration from 1 to 120 weeks or months.'); return }
    const records = kind === 'unit' ? structure.units : kind === 'department' ? structure.departments : structure.programmes
    if (records.some((record) => record.id !== editingId && record.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      toast.error(`A ${kind} with this name already exists.`)
      return
    }
    const id = editingId ?? `${kind}-${crypto.randomUUID()}`
    const updateUnit = (unit: AcademicUnit): AcademicUnit => {
      const updated = { ...unit, name: cleanName, type: unitType.trim() || 'Academic unit' }
      if (parentUnitId) updated.parentUnitId = parentUnitId
      else delete updated.parentUnitId
      return updated
    }
    const updateDepartment = (department: AcademicDepartment): AcademicDepartment => {
      const updated = { ...department, name: cleanName }
      if (unitId) updated.unitId = unitId
      else delete updated.unitId
      return updated
    }
    const updateProgramme = (programme: AcademicProgramme): AcademicProgramme => {
      const updated = { ...programme, name: cleanName }
      updated.type = programmeType
      if (programmeType === 'Professional') { updated.durationValue = parsedDuration; updated.durationUnit = programmeDurationUnit }
      else { delete updated.durationValue; delete updated.durationUnit }
      if (departmentId) updated.departmentId = departmentId
      else delete updated.departmentId
      if (!departmentId && unitId) updated.unitId = unitId
      else delete updated.unitId
      return updated
    }
    const next: AcademicStructureData = kind === 'unit'
      ? { ...structure, units: editingId
          ? structure.units.map((unit) => unit.id === id ? updateUnit(unit) : unit)
          : [{ id, name: cleanName, type: unitType.trim() || 'Academic unit', ...(parentUnitId ? { parentUnitId } : {}) }, ...structure.units] }
      : kind === 'department'
        ? { ...structure, departments: editingId
            ? structure.departments.map((department) => department.id === id ? updateDepartment(department) : department)
            : [{ id, name: cleanName, ...(unitId ? { unitId } : {}) }, ...structure.departments] }
        : { ...structure, programmes: editingId
            ? structure.programmes.map((programme) => programme.id === id ? updateProgramme(programme) : programme)
            : [{ id, name: cleanName, type: programmeType, ...(programmeType === 'Professional' ? { durationValue: parsedDuration, durationUnit: programmeDurationUnit } : {}), ...(departmentId ? { departmentId } : {}), ...(!departmentId && unitId ? { unitId } : {}) }, ...structure.programmes] }
    if (kind === 'programme' && editingId) {
      const previousName = structure.programmes.find((programme) => programme.id === editingId)?.name
      if (previousName && previousName !== cleanName) {
        next.tutorAssignments = next.tutorAssignments.map((assignment) => ({
          ...assignment,
          programmes: assignment.programmes.map((programme) => programme === previousName ? cleanName : programme),
          ...(assignment.fixedLectureTimes ? { fixedLectureTimes: assignment.fixedLectureTimes.map((slot) => slot.programme === previousName ? { ...slot, programme: cleanName } : slot) } : {}),
        }))
      }
    }
    setSaving(true)
    try {
      const saved = await persistAcademicStructure(next)
      setStructure(saved)
      setAssignments(saved.tutorAssignments)
      closeDialog()
      toast.success(`${recordKindLabel(kind)} ${editingId ? 'updated' : 'created'}.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not save ${recordKindLabel(kind).toLowerCase()}.`)
    } finally { setSaving(false) }
  }

  async function deleteRecord(recordKind: RecordKind, record: AcademicRecord) {
    if (!canManage || loading || loadError || saving) return
    const removedUnits = new Set<string>()
    const removedDepartments = new Set<string>()
    const removedProgrammes = new Set<string>()
    if (recordKind === 'unit') {
      removedUnits.add(record.id)
      let expanded = true
      while (expanded) {
        expanded = false
        for (const unit of structure.units) if (unit.parentUnitId && removedUnits.has(unit.parentUnitId) && !removedUnits.has(unit.id)) { removedUnits.add(unit.id); expanded = true }
      }
      for (const department of structure.departments) if (department.unitId && removedUnits.has(department.unitId)) removedDepartments.add(department.id)
      for (const programme of structure.programmes) if ((programme.unitId && removedUnits.has(programme.unitId)) || (programme.departmentId && removedDepartments.has(programme.departmentId))) removedProgrammes.add(programme.id)
    } else if (recordKind === 'department') {
      removedDepartments.add(record.id)
      for (const programme of structure.programmes) if (programme.departmentId === record.id) removedProgrammes.add(programme.id)
    } else removedProgrammes.add(record.id)

    const programmeNames = new Set(structure.programmes.filter((programme) => removedProgrammes.has(programme.id)).map((programme) => programme.name))
    const dependentSummary = recordKind === 'unit'
      ? ` This will also remove ${Math.max(0, removedUnits.size - 1)} subunits, ${removedDepartments.size} departments, and ${removedProgrammes.size} programmes beneath it.`
      : recordKind === 'department' ? ` This will also remove ${removedProgrammes.size} programmes in it.` : ''
    if (!await confirm({ title: `Delete ${recordKindLabel(recordKind).toLowerCase()}?`, description: `Delete “${record.name}”?${dependentSummary} Tutor assignments and scheduled teaching references to removed programmes will also be updated. This cannot be undone.`, confirmLabel: 'Delete permanently', destructive: true })) return

    const next: AcademicStructureData = {
      ...structure,
      units: structure.units.filter((item) => !removedUnits.has(item.id)),
      departments: structure.departments.filter((item) => !removedDepartments.has(item.id)),
      programmes: structure.programmes.filter((item) => !removedProgrammes.has(item.id)),
      tutorAssignments: structure.tutorAssignments.map((assignment) => ({
        ...assignment,
        programmes: assignment.programmes.filter((name) => !programmeNames.has(name)),
        ...(assignment.fixedLectureTimes ? { fixedLectureTimes: assignment.fixedLectureTimes.filter((slot) => !programmeNames.has(slot.programme)) } : {}),
      })),
    }
    setSaving(true)
    try {
      const saved = await persistAcademicStructure(next)
      setStructure(saved); setAssignments(saved.tutorAssignments); setCollapsedNodes(new Set([...collapsedNodes].filter((id) => !removedUnits.has(id) && !removedDepartments.has(id))))
      setActionRecord(null)
      toast.success(`${recordKindLabel(recordKind)} deleted.`)
    } catch (error) { toast.error(error instanceof Error ? error.message : `Could not delete ${recordKindLabel(recordKind).toLowerCase()}.`) }
    finally { setSaving(false) }
  }

  function recordActions(recordKind: RecordKind, record: AcademicRecord) {
    if (!canManage) return null
    return <button className="academic-actions-trigger" type="button" aria-label={`Actions for ${record.name}`} aria-haspopup="dialog" disabled={saving || loading || Boolean(loadError)} onClick={() => setActionRecord({ kind: recordKind, record })}><Ellipsis size={17}/><span>Actions</span></button>
  }

  function renderProgramme(programme: AcademicProgramme, placement?: string): ReactNode {
    const typeLabel = programme.type === 'Professional' ? `Professional · ${programme.durationValue} ${programme.durationUnit?.toLowerCase() ?? 'weeks'}` : 'Academic programme'
    return <div className="academic-tree-row programme" key={programme.id}>
      <span className="academic-record-icon green"><BookOpen size={15}/></span>
      <span className="academic-tree-copy"><b>{programme.name}</b><small>{placement ? `${placement} · ${typeLabel}` : typeLabel}</small></span>
      {recordActions('programme', programme)}
    </div>
  }

  function renderDepartment(department: AcademicDepartment): ReactNode {
    const children = visibleProgrammes.filter((programme) => programme.departmentId === department.id)
    const collapsed = collapsedNodes.has(department.id)
    return <section className="academic-tree-branch department" key={department.id}>
      <div className="academic-tree-row">
        {children.length > 0 && <button className="academic-tree-disclosure" type="button" aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${department.name}`} aria-expanded={!collapsed} onClick={() => toggleNode(department.id)}>{collapsed ? <ChevronRight size={15}/> : <ChevronDown size={15}/>}</button>}
        <span className="academic-record-icon purple"><Layers3 size={15}/></span>
        <span className="academic-tree-copy"><b>{department.name}</b><small>Department</small></span>
        <span className="academic-tree-count">{children.length} programmes</span>
        {recordActions('department', department)}
      </div>
      {children.length > 0 && !collapsed ? <div className="academic-tree-children">{children.map((programme) => renderProgramme(programme, department.name))}</div> : children.length === 0 ? <div className="academic-tree-empty">No programmes linked to this department yet.</div> : null}
    </section>
  }

  function renderUnit(unit: AcademicUnit, ancestors = new Set<string>()): ReactNode {
    if (ancestors.has(unit.id)) return null
    const nextAncestors = new Set(ancestors).add(unit.id)
    const children = visibleUnits.filter((child) => child.parentUnitId === unit.id)
    const childDepartments = visibleDepartments.filter((department) => department.unitId === unit.id)
    const childProgrammes = visibleProgrammes.filter((programme) => !programme.departmentId && programme.unitId === unit.id)
    const count = children.length + childDepartments.length + childProgrammes.length
    const collapsed = collapsedNodes.has(unit.id)
    return <section className="academic-tree-branch unit" key={unit.id}>
      <div className="academic-tree-row">
        {count > 0 && <button className="academic-tree-disclosure" type="button" aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${unit.name}`} aria-expanded={!collapsed} onClick={() => toggleNode(unit.id)}>{collapsed ? <ChevronRight size={15}/> : <ChevronDown size={15}/>}</button>}
        <span className="academic-record-icon"><Building2 size={15}/></span>
        <span className="academic-tree-copy"><b>{unit.name}</b><small>{unit.type}{unit.parentUnitId ? ` · within ${unitName(unit.parentUnitId)}` : ' · Top-level unit'}</small></span>
        <span className="academic-tree-count">{children.length} subunits · {childDepartments.length} departments · {childProgrammes.length} programmes</span>
        {recordActions('unit', unit)}
      </div>
      {!collapsed && <div className="academic-tree-children">
        {children.map((child) => renderUnit(child, nextAncestors))}
        {childDepartments.map(renderDepartment)}
        {childProgrammes.map((programme) => renderProgramme(programme, unit.name))}
        {count === 0 && <div className="academic-tree-empty">No departments or programmes yet.</div>}
      </div>}
    </section>
  }

  const visibleUnitSet = new Set(visibleUnits.map((unit) => unit.id))
  const rootUnits = visibleUnits.filter((unit) => !unit.parentUnitId || !visibleUnitSet.has(unit.parentUnitId))
  const standaloneDepartments = visibleDepartments.filter((department) => !department.unitId || !visibleUnitSet.has(department.unitId))
  const standaloneProgrammes = visibleProgrammes.filter((programme) => !programme.departmentId && (!programme.unitId || !visibleUnitSet.has(programme.unitId)))
  const totalVisible = visibleUnits.length + visibleDepartments.length + visibleProgrammes.length
  const unitName = (id?: string) => structure.units.find((unit) => unit.id === id)?.name ?? 'Top-level unit'

  async function saveAssignment() {
    if (!canManage || loading || loadError || saving) return
    const tutor = tutorMembers.find((member) => member.id === tutorUserId)
    if (!tutor || assignedProgrammes.length === 0) { toast.error('Select an active staff member and at least one programme.'); return }
    const existing = assignments.find((item) => item.tutorUserId === tutor.id)
    const nextAssignments = [...assignments.filter((item) => item.tutorUserId !== tutor.id), { ...existing, tutorUserId: tutor.id, tutorName: tutor.name, programmes: assignedProgrammes }]
    setSaving(true)
    try {
      const saved = await persistAcademicStructure({ ...structure, tutorAssignments: nextAssignments })
      setStructure(saved); setAssignments(saved.tutorAssignments); setTutorUserId(''); setAssignedProgrammes([])
      toast.success('Tutor programme assignment saved.')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save assignment.') }
    finally { setSaving(false) }
  }

  async function removeAssignment(userIdToRemove?: string) {
    if (loading || loadError || saving) return
    const target = assignments.find((item) => item.tutorUserId === userIdToRemove)
    if (!target || !await confirm({ title: 'Remove tutor assignment?', description: `Remove ${target.tutorName} and their programme access?`, confirmLabel: 'Remove assignment', destructive: true })) return
    setSaving(true)
    try {
      const next = assignments.filter((item) => item.tutorUserId !== userIdToRemove)
      const saved = await persistAcademicStructure({ ...structure, tutorAssignments: next })
      setStructure(saved); setAssignments(saved.tutorAssignments); toast.success('Tutor assignment removed.', { action: { label: 'Undo', onClick: () => { const current = getAcademicStructure().tutorAssignments; if (current.some((item) => item.tutorUserId === target.tutorUserId)) return; void persistAcademicStructure({ ...getAcademicStructure(), tutorAssignments: [...current, target] }).then((restored) => { setStructure(restored); setAssignments(restored.tutorAssignments); toast.success('Tutor assignment restored') }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : 'Could not restore tutor assignment.')) } } })
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not remove assignment.') }
    finally { setSaving(false) }
  }

  async function inviteTutor() {
    if (!inviteEmail.trim()) { toast.error('Enter the tutor’s institution email address.'); return }
    setInvitingTutor(true)
    try { const invitation = await inviteInstitutionMember(inviteEmail, 'Class Tutor'); setInviteEmail(''); toast.success(`Invitation sent to ${invitation.email}. They can be assigned after accepting it.`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send tutor invitation.') }
    finally { setInvitingTutor(false) }
  }

  return <div className="page academic-structure-page" aria-busy={loading}>{confirmDialog}<ActionDialog open={Boolean(actionRecord)} title={actionRecord ? `${recordKindLabel(actionRecord.kind)} actions` : 'Academic record actions'} description={actionRecord?.record.name} onClose={() => setActionRecord(null)} actions={actionRecord ? [{ label: `Edit ${recordKindLabel(actionRecord.kind).toLowerCase()}`, icon: <Pencil size={15}/>, onSelect: () => openDialog(actionRecord.kind, actionRecord.record) }, { label: `Delete ${recordKindLabel(actionRecord.kind).toLowerCase()}`, icon: <Trash2 size={15}/>, destructive: true, onSelect: () => void deleteRecord(actionRecord.kind, actionRecord.record) }] : []}/>
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Academic structure" description={canManage ? 'Organize your faculties, departments and programmes in one clear hierarchy.' : 'View the institution’s organizational units, departments and programmes.'} actions={canManage ? <button className="button primary" onClick={() => openDialog('unit')} disabled={loading || Boolean(loadError)}><Plus size={15}/> Add organizational unit</button> : undefined}/>
    {loading && <div className="academic-page-state" role="status">Loading academic structure…</div>}
    {loadError && <div className="academic-page-state error" role="alert"><span>{loadError}</span><button className="button secondary small" onClick={() => { setLoading(true); setLoadError(''); loadAcademicStructure().then((data) => { setStructure(data); setAssignments(data.tutorAssignments) }).catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'Could not load academic structure.')).finally(() => setLoading(false)) }}>Retry</button></div>}

    <section className="metric-grid academic-structure-metrics">
      <div className="metric-card"><div className="metric-top"><span>Organizational units</span><i className="metric-icon blue"><Building2 size={16}/></i></div><div className="metric-value">{visibleUnits.length}</div><div className="metric-foot"><span>Faculties, schools and other units</span></div></div>
      <div className="metric-card"><div className="metric-top"><span>Departments</span><i className="metric-icon purple"><Layers3 size={16}/></i></div><div className="metric-value">{visibleDepartments.length}</div><div className="metric-foot"><span>Grouped under their organizational unit</span></div></div>
      <div className="metric-card"><div className="metric-top"><span>Programmes</span><i className="metric-icon green"><GraduationCap size={16}/></i></div><div className="metric-value">{visibleProgrammes.length}</div><div className="metric-foot"><span>Linked to a department, unit or institution</span></div></div>
    </section>

    <nav className="academic-section-nav" aria-label="Academic structure sections">
      <span className="academic-section-nav-label">Jump to</span>
      <button type="button" onClick={() => scrollToSection('academic-hierarchy')}>Academic hierarchy <span>{totalVisible}</span></button>
      {canManage && <button type="button" onClick={() => scrollToSection('academic-tutor-assignments')}>Tutor assignments <span>{assignments.length}</span></button>}
    </nav>

    <section className="card academic-hierarchy-card" id="academic-hierarchy">
      <div className="academic-hierarchy-heading">
        <div><span className="academic-section-eyebrow">INSTITUTION ORGANIZATION</span><h2>Academic hierarchy</h2><p>Review each unit and its departments and programmes. Edit a record from its row.</p></div>
        <div className="academic-hierarchy-actions"><button className="button secondary small" onClick={() => setCollapsedNodes(new Set([...visibleUnits.map((item) => item.id), ...visibleDepartments.map((item) => item.id)]))} disabled={!totalVisible}>Collapse all</button><button className="button secondary small" onClick={() => setCollapsedNodes(new Set())} disabled={!collapsedNodes.size}>Expand all</button>{canManage && <><button className="button secondary small" onClick={() => openDialog('department')} disabled={loading || Boolean(loadError)}><Plus size={14}/> Department</button><button className="button secondary small" onClick={() => openDialog('programme')} disabled={loading || Boolean(loadError)}><Plus size={14}/> Programme</button></>}</div>
      </div>
      {totalVisible === 0 ? <div className="academic-hierarchy-empty"><Building2 size={22}/><b>{role === 'Class Tutor' ? 'No assigned academic structure' : 'Your academic structure is empty'}</b><span>{role === 'Class Tutor' ? 'Ask an administrator to assign programmes to your profile.' : 'Add an organizational unit, department or programme to get started.'}</span></div> : <div className="academic-hierarchy-tree">
        {rootUnits.map((unit) => renderUnit(unit))}
        {standaloneDepartments.map(renderDepartment)}
        {standaloneProgrammes.length > 0 && <div className="academic-standalone-programmes"><div className="academic-standalone-heading">Standalone programmes <small>Not assigned to a department or organizational unit</small></div>{standaloneProgrammes.map((programme) => renderProgramme(programme, 'Standalone'))}</div>}
      </div>}
    </section>

    {canManage && <section className="card academic-structure-card tutor-assignments-card"><div className="card-head"><div><h2>Tutor programme assignments</h2><p>Assign any active institution staff member, regardless of role. Invite new tutors by email; they become selectable after accepting.</p></div><span className="academic-record-icon purple"><UserRound size={16}/></span></div><div className="tutor-assignment-form"><label className="form-label">Institution staff<input type="search" value={tutorSearch} onChange={(event) => setTutorSearch(event.target.value)} placeholder="Search staff by name, email or role"/><select value={tutorUserId} onChange={(event) => setTutorUserId(event.target.value)}><option value="">Select institution staff</option>{selectableTutorMembers.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.role} · {member.email}</option>)}</select>{tutorMembersLoading ? <small>Loading institution staff...</small> : tutorMembers.length === 0 ? <small>No active institution staff accounts were found.</small> : filteredTutorMembers.length === 0 && <small>No staff match this search.</small>}</label><div className="tutor-assignment-programmes"><b>Assigned programmes</b>{structure.programmes.length ? structure.programmes.map((programme) => <label key={programme.id}><input type="checkbox" checked={assignedProgrammes.includes(programme.name)} onChange={() => setAssignedProgrammes((current) => current.includes(programme.name) ? current.filter((item) => item !== programme.name) : [...current, programme.name])}/>{programme.name}</label>) : <small>Create programmes before assigning a tutor.</small>}</div><button className="button primary" onClick={saveAssignment} disabled={saving || loading || tutorMembersLoading || Boolean(loadError)}><Plus size={14}/> Save assignment</button></div><div className="tutor-invite-row"><label className="form-label">Tutor not listed? Invite by email<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="tutor@institution.edu"/></label><button className="button secondary" onClick={() => void inviteTutor()} disabled={invitingTutor}>{invitingTutor ? 'Sending…' : 'Send invitation'}</button></div><div className="tutor-assignment-list">{assignments.map((assignment) => <div className="academic-record" key={assignment.tutorUserId ?? assignment.tutorName}><span className="academic-record-icon"><UserRound size={16}/></span><span><b>{assignment.tutorName}</b><small>{assignment.programmes.join(' · ')}</small></span><button className="icon-button danger-icon" disabled={saving || loading} aria-label={`Remove ${assignment.tutorName} assignment`} onClick={() => void removeAssignment(assignment.tutorUserId)}><Trash2 size={15}/></button></div>)}{assignments.length === 0 && <div className="academic-empty">No tutor assignments configured.</div>}</div></section>}

    {canManage && kind && <div className="modal-backdrop" onClick={closeDialog}><section ref={dialogRef} className="modal academic-record-dialog" role="dialog" aria-modal="true" aria-labelledby="academic-record-title" onClick={(event) => event.stopPropagation()}>
      <div className="modal-head"><div><span className="academic-section-eyebrow">{editingId ? 'EDIT RECORD' : 'ADD TO HIERARCHY'}</span><h2 id="academic-record-title">{editingId ? `Edit ${recordKindLabel(kind).toLowerCase()}` : `Add ${recordKindLabel(kind).toLowerCase()}`}</h2><p>{kind === 'unit' ? 'Set its name, unit type and optional parent unit.' : kind === 'department' ? 'Place the department under an organizational unit, or leave it institution-wide.' : 'Place the programme under a department, a unit, or leave it institution-wide.'}</p></div><button className="icon-button" onClick={closeDialog} aria-label="Close dialog"><X size={18}/></button></div>
      <label className="form-label">{kind === 'unit' ? 'Unit name' : kind === 'department' ? 'Department name' : 'Programme name'}<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === 'unit' ? 'e.g. Faculty of Science' : kind === 'department' ? 'e.g. Department of Computing' : 'e.g. Computer Science'}/></label>
      {kind === 'unit' && <><label className="form-label">Unit type<input list="academic-unit-types" value={unitType} onChange={(event) => setUnitType(event.target.value)} placeholder="Faculty, College, School…"/><datalist id="academic-unit-types">{['Faculty', 'College', 'School', 'Institute', 'Centre'].map((type) => <option key={type} value={type}/>)}</datalist></label><label className="form-label">Parent unit<select value={parentUnitId} onChange={(event) => setParentUnitId(event.target.value)}><option value="">Top-level unit</option>{unitOptions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select></label></>}
      {kind === 'department' && <label className="form-label">Organizational unit<select value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="">Institution-wide department</option>{structure.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select></label>}
      {kind === 'programme' && <><label className="form-label">Programme type<select value={programmeType} onChange={(event) => setProgrammeType(event.target.value as 'Academic' | 'Professional')}><option>Academic</option><option>Professional</option></select><small>{programmeType === 'Professional' ? 'Short professional programmes are not assigned academic levels.' : 'Academic programmes use standard levels such as 100 Level and 200 Level.'}</small></label>{programmeType === 'Professional' && <div className="academic-programme-duration"><label className="form-label">Programme duration<input type="number" required min="1" max="120" step="1" value={programmeDuration} onChange={(event) => setProgrammeDuration(event.target.value)}/></label><label className="form-label">Duration unit<select value={programmeDurationUnit} onChange={(event) => setProgrammeDurationUnit(event.target.value as 'Weeks' | 'Months')}><option>Weeks</option><option>Months</option></select></label></div>}<label className="form-label">Department (optional)<select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); if (event.target.value) setUnitId('') }}><option value="">No department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label><label className="form-label">Organizational unit (optional)<select value={unitId} disabled={Boolean(departmentId)} onChange={(event) => setUnitId(event.target.value)}><option value="">No unit — standalone programme</option>{structure.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} · {unit.type}</option>)}</select>{departmentId ? <small className="academic-parent-note">This programme will appear under its department.</small> : selectedUnit ? <small className="academic-parent-note">This programme will appear under {selectedUnit.name}.</small> : <small className="academic-parent-note">Leave both optional fields unselected to keep this programme independent.</small>}</label></>}
      <div className="modal-actions"><button className="button secondary" onClick={closeDialog}>Cancel</button><button className="button primary" onClick={() => void saveRecord()} disabled={saving || loading}>{saving ? 'Saving…' : editingId ? 'Save changes' : `Create ${kind === 'unit' ? 'unit' : kind}`}</button></div>
    </section></div>}
  </div>
}

function recordKindLabel(kind: RecordKind): string {
  return kind === 'unit' ? 'Organizational unit' : kind === 'department' ? 'Department' : 'Programme'
}
