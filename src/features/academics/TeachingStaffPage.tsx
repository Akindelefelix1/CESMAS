import { useEffect, useState } from 'react'
import { CalendarClock, Clock3, MapPin, Plus, Trash2, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { academicStructureStorageKey, getAcademicStructure, loadAcademicStructure, persistAcademicStructure } from './academic-structure'
import { tutorAssignmentsStorageKey, type FixedLectureTime, type TutorAssignment } from './tutor-assignments'
import { inviteInstitutionMember, loadInstitutionDirectory, type InstitutionMember } from '@/features/auth/institution-members'
import './teaching-staff.css'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export default function TeachingStaffPage({ canManageDirectory = false, canSchedule = false }: { canManageDirectory?: boolean; canSchedule?: boolean }) {
  const [assignments, setAssignments] = useState<TutorAssignment[]>([])
  const [members, setMembers] = useState<InstitutionMember[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [programmes, setProgrammes] = useState(() => getAcademicStructure().programmes)
  const [selectedStaff, setSelectedStaff] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)
  const [title, setTitle] = useState('')
  const [programme, setProgramme] = useState('')
  const [cohort, setCohort] = useState('')
  const [day, setDay] = useState('Monday')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [location, setLocation] = useState('')
  useEffect(() => {
    let active = true
    const refreshFromApi = () => { setLoadError(''); loadAcademicStructure().then((data) => { if (active) { setAssignments(data.tutorAssignments); setProgrammes(data.programmes); setLoaded(true) } }).catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load teaching assignments.') }) }
    refreshFromApi()
    if (canManageDirectory) loadInstitutionDirectory().then((data) => { if (active) setMembers(data.members.filter((member) => member.active && member.role === 'Class Tutor')) }).catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load institution members.') })
    const refresh = (event: StorageEvent) => { if (event.key === tutorAssignmentsStorageKey || event.key === academicStructureStorageKey || event.key === null) { const data = getAcademicStructure(); setAssignments(data.tutorAssignments); setProgrammes(data.programmes); setLoaded(true) } }
    window.addEventListener('storage', refresh)
    return () => { active = false; window.removeEventListener('storage', refresh) }
  }, [canManageDirectory, reload])
  const staff = assignments.find((item) => item.tutorUserId === selectedStaff)
  const setStaff = async (next: TutorAssignment[]): Promise<boolean> => { if (!loaded) { toast.error('Wait for teaching assignments to finish loading before saving.'); return false } try { const saved = await persistAcademicStructure({ ...getAcademicStructure(), tutorAssignments: next }); setAssignments(saved.tutorAssignments); setProgrammes(saved.programmes); return true } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save teaching staff.'); return false } }
  const addStaff = async () => {
    const member = members.find((item) => item.id === selectedStaff)
    if (!member) { toast.error('Select an active institution Class Tutor.'); return }
    if (assignments.some((item) => item.tutorUserId === member.id)) { toast.error('This tutor is already in the teaching directory.'); return }
    if (await setStaff([...assignments, { tutorUserId: member.id, tutorName: member.name, programmes: [], fixedLectureTimes: [] }])) toast.success('Teaching staff added')
  }
  const inviteTutor = async () => {
    if (!inviteEmail.trim()) { toast.error('Enter the tutor’s institution email.'); return }
    setInviting(true)
    try { const invitation = await inviteInstitutionMember(inviteEmail, 'Class Tutor'); setInviteEmail(''); toast.success(`Invitation sent to ${invitation.email}. Add them after they accept.`) }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send invitation.') }
    finally { setInviting(false) }
  }
  const addLectureTime = async () => {
    if (!staff) { toast.error('Select a staff member first'); return }
    if (title.trim().length < 2 || !programme || !cohort.trim() || !location.trim() || endTime <= startTime) { toast.error('Complete the lecture details and use a valid time range'); return }
    const nextSlot: FixedLectureTime = { id: `LECT-${crypto.randomUUID()}`, title: title.trim(), programme, cohort: cohort.trim(), day, startTime, endTime, location: location.trim() }
    if (await setStaff(assignments.map((item) => item.tutorUserId === staff.tutorUserId ? { ...item, fixedLectureTimes: [...(item.fixedLectureTimes ?? []), nextSlot] } : item))) { setTitle(''); setCohort(''); setLocation(''); toast.success('Fixed lecture time added') }
  }
  const removeLectureTime = async (staffId: string, slotId: string) => { if (await setStaff(assignments.map((item) => item.tutorUserId === staffId ? { ...item, fixedLectureTimes: (item.fixedLectureTimes ?? []).filter((slot) => slot.id !== slotId) } : item))) toast.success('Fixed lecture time removed') }
  const removeStaff = async (staffId: string, name: string) => { if (!window.confirm(`Remove ${name} and their fixed lecture times?`)) return; if (await setStaff(assignments.filter((item) => item.tutorUserId !== staffId))) { if (selectedStaff === staffId) setSelectedStaff(''); toast.success('Teaching staff removed') } }
  const lectureCount = assignments.reduce((total, item) => total + (item.fixedLectureTimes?.length ?? 0), 0)
  return <div className="page teaching-staff-page"><PageHeading eyebrow="ACADEMIC SERVICES" title="Teaching staff & fixed times" description="Manage institution tutors, their programme assignments and recurring lecture commitments."/>
    {!loaded && <div className="teaching-staff-empty" role={loadError ? 'alert' : 'status'}>{loadError || 'Loading teaching assignments from the institution workspace…'}{loadError && <button className="button secondary small" onClick={() => setReload((value) => value + 1)}>Retry</button>}</div>}
    <div className="teaching-staff-metrics"><div className="card"><span>Teaching staff</span><b>{assignments.length}</b><small>Institution Class Tutors</small></div><div className="card"><span>Fixed lecture times</span><b>{lectureCount}</b><small>Recurring weekly commitments</small></div><div className="card"><span>Programmes covered</span><b>{new Set(assignments.flatMap((item) => item.programmes)).size}</b><small>Across assigned teaching profiles</small></div></div>
    <section className="teaching-staff-layout"><div className="card teaching-staff-directory"><div className="card-head"><div><h2>Teaching staff directory</h2><p>Only active institution members can be added.</p></div><UserRound size={18}/></div>
      {canManageDirectory && <><div className="teaching-staff-add"><select aria-label="Select existing institution tutor" value={selectedStaff && !staff ? selectedStaff : ''} onChange={(event) => setSelectedStaff(event.target.value)}><option value="">Select an active Class Tutor</option>{members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}</select><button className="button primary small" onClick={() => void addStaff()}><Plus size={14}/> Add</button></div>
      <div className="teaching-staff-add"><input type="email" aria-label="Invite tutor by email" placeholder="Invite a new tutor by email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)}/><button className="button secondary small" disabled={inviting} onClick={() => void inviteTutor()}>{inviting ? 'Sending…' : 'Invite'}</button></div></>}
      <div className="teaching-staff-list">{assignments.map((item) => <div key={item.tutorUserId ?? item.tutorName} className="teaching-staff-row"><button className={`teaching-staff-person ${item.tutorUserId === selectedStaff ? 'selected' : ''}`} onClick={() => setSelectedStaff(item.tutorUserId ?? '')}><span className="teaching-staff-avatar"><UserRound size={16}/></span><span><b>{item.tutorName}</b><small>{item.programmes.length} programme{item.programmes.length === 1 ? '' : 's'} · {item.fixedLectureTimes?.length ?? 0} fixed times</small></span><span className="staff-select-indicator"/></button>{canManageDirectory && <button className="icon-button danger-icon" aria-label={`Remove ${item.tutorName}`} onClick={() => void removeStaff(item.tutorUserId ?? '', item.tutorName)}><Trash2 size={14}/></button>}</div>)}{assignments.length === 0 && <div className="teaching-staff-empty">No teaching staff have been configured.</div>}</div></div>
      <div className="card teaching-staff-schedule"><div className="card-head"><div><h2>{staff ? staff.tutorName : 'Staff lecture schedule'}</h2><p>{staff ? `Programme access: ${staff.programmes.join(', ') || 'Not assigned yet'}` : 'Select a staff profile to view fixed lecture times.'}</p></div><CalendarClock size={18}/></div>{staff && <>{canSchedule && <div className="fixed-lecture-form"><h3>Add fixed weekly lecture</h3><div className="fixed-lecture-grid"><label className="form-label">Lecture / course title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Data Structures"/></label><label className="form-label">Programme<select value={programme} onChange={(event) => setProgramme(event.target.value)}><option value="">Select programme</option>{programmes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label><label className="form-label">Cohort<input value={cohort} onChange={(event) => setCohort(event.target.value)} placeholder="e.g. 300 Level"/></label><label className="form-label">Day<select value={day} onChange={(event) => setDay(event.target.value)}>{weekdays.map((item) => <option key={item}>{item}</option>)}</select></label><label className="form-label">Starts<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)}/></label><label className="form-label">Ends<input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)}/></label><label className="form-label wide">Location<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Lecture hall or virtual room"/></label></div><button className="button primary small" onClick={() => void addLectureTime()}><Plus size={14}/> Add fixed lecture time</button></div>}<div className="fixed-lecture-list"><h3>Recurring weekly commitments</h3>{(staff.fixedLectureTimes ?? []).length ? [...(staff.fixedLectureTimes ?? [])].sort((a,b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day) || a.startTime.localeCompare(b.startTime)).map((slot) => <article key={slot.id}><span className="fixed-lecture-icon"><Clock3 size={16}/></span><div className="fixed-lecture-detail"><b>{slot.title} <small>{slot.programme}</small></b><span>{slot.day} · {slot.startTime}–{slot.endTime} · {slot.cohort}</span><small><MapPin size={12}/>{slot.location}</small></div>{canSchedule && <button className="icon-button danger-icon" aria-label={`Remove ${slot.title}`} onClick={() => void removeLectureTime(staff.tutorUserId ?? '', slot.id)}><Trash2 size={15}/></button>}</article>) : <div className="teaching-staff-empty">No fixed lecture times recorded for this staff member.</div>}</div></>}</div></section>
  </div>
}
