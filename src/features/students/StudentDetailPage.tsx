import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, BookOpen, CreditCard, Mail, MapPin, Phone, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { loadStudent, removeStudent, saveStudent, type StudentRecord } from './students-api'
import './student-detail.css'
import type { Role } from '@/types'
import { loadStudentAttendanceSummary, type StudentAttendanceSummary } from '@/features/attendance/attendance-api'

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return <div className="student-detail-item"><dt>{label}</dt><dd>{children || 'Not provided'}</dd></div>
}

const display = (value: string | number | null | undefined) => value === null || value === undefined || value === '' ? 'Not provided' : String(value)
const phoneLink = (value: string | null) => value ? <a href={`tel:${value.replace(/[^+\d]/g, '')}`}><Phone size={14}/>{value}</a> : 'Not provided'

export default function StudentDetailPage({ canManage = false }: { role?: Role; actorName?: string; canManage?: boolean }) {
  const { studentId = '' } = useParams()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<{ id: string; student?: StudentRecord; error?: string } | null>(null)
  const [statusValue, setStatusValue] = useState<StudentRecord['status']>('Pending')
  const [savingStatus, setSavingStatus] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [attendance, setAttendance] = useState<{ studentNumber: string; summary?: StudentAttendanceSummary; error?: string } | null>(null)
  const { confirm, dialog: confirmDialog } = useConfirmDialog()

  useEffect(() => {
    let active = true
    void loadStudent(studentId).then((record) => { if (active) { setProfile({ id: studentId, student: record }); setStatusValue(record.status); setAttendance({ studentNumber: record.id }); void loadStudentAttendanceSummary(record.id).then((summary) => { if (active) setAttendance({ studentNumber: record.id, summary }) }).catch((reason: unknown) => { if (active) setAttendance({ studentNumber: record.id, error: reason instanceof Error ? reason.message : 'Attendance summary is unavailable.' }) }) } }).catch((reason: unknown) => { if (active) setProfile({ id: studentId, error: reason instanceof Error ? reason.message : 'Could not load student profile.' }) })
    return () => { active = false }
  }, [studentId])

  const loading = profile?.id !== studentId
  const student = profile?.id === studentId ? profile.student ?? null : null
  const error = profile?.id === studentId ? profile.error ?? '' : ''
  if (loading) return <div className="page student-detail-page"><PageHeading eyebrow="STUDENT PROFILE" title="Loading student profile" description="Loading saved student details." actions={<button className="button secondary" onClick={() => navigate('/students')}><ArrowLeft size={15}/> Back to students</button>}/></div>
  if (error || !student) return <div className="page student-detail-page"><PageHeading eyebrow="STUDENT DIRECTORY" title="Student profile unavailable" description={error || 'This student record could not be found or is not available to your account.'} actions={<button className="button secondary" onClick={() => navigate('/students')}><ArrowLeft size={15}/> Back to students</button>}/></div>

  const initials = student.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const statusClass = student.status === 'Active' ? 'success' : student.status === 'Pending' ? 'pending' : 'neutral'
  const balance = student.balance === null ? 'Not recorded' : student.balance ? `₦${student.balance.toLocaleString('en-NG')}` : '₦0'
  const updateStatus = async () => {
    setSavingStatus(true)
    try {
      const updated = await saveStudent({ status: statusValue }, student.id)
      setProfile({ id: studentId, student: updated })
      toast.success(`Student status changed to ${updated.status}.`)
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not update student status.') }
    finally { setSavingStatus(false) }
  }
  const deleteProfile = async () => {
    if (!await confirm({ title: 'Delete student record?', description: `Delete ${student.name}'s student record? This action cannot be undone.`, confirmLabel: 'Delete student', destructive: true })) return
    setDeleting(true)
    try { await removeStudent(student.id); toast.success('Student record deleted.'); navigate('/students', { replace: true }) }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not delete student record.') }
    finally { setDeleting(false) }
  }

  return <div className="page student-detail-page">{confirmDialog}
    <PageHeading eyebrow="STUDENT PROFILE" title={student.name} description="Student identity, academic standing and account information." actions={<>{canManage && <button className="button secondary student-delete-button" onClick={() => void deleteProfile()} disabled={deleting}><Trash2 size={15}/>{deleting ? 'Deleting…' : 'Delete student'}</button>}<button className="button secondary" onClick={() => navigate('/students')}><ArrowLeft size={15}/> Student directory</button></>}/>
    <section className="student-profile-banner card"><div className="student-profile-identity"><div className="student-profile-avatar" aria-hidden="true">{initials}</div><div><span className="student-id-label">STUDENT ID</span><h2>{student.id}</h2><div className="student-profile-meta"><span><BookOpen size={14}/>{student.programme}</span><span>{student.level}</span></div></div></div><div className="student-profile-status"><span className={`badge ${statusClass}`}>{student.status}</span>{canManage && <div className="student-status-actions"><label className="sr-only" htmlFor="student-status">Student status</label><select id="student-status" className="select-small" value={statusValue} onChange={(event) => setStatusValue(event.target.value as StudentRecord['status'])}><option>Pending</option><option>Active</option><option>On leave</option></select><button className="button secondary small" onClick={() => void updateStatus()} disabled={savingStatus || statusValue === student.status}>{savingStatus ? 'Saving…' : 'Update status'}</button></div>}</div></section>
    <section className="student-detail-stats" aria-label="Academic and account summary"><div className="student-stat card"><span>Current GPA</span><strong>{display(student.gpa)}</strong><small>Academic standing</small></div><div className="student-stat card"><span>Completed credits</span><strong>{student.completedCredits === null ? 'Not recorded' : `${student.completedCredits} credits`}</strong><small>Degree progress</small></div><div className="student-stat card"><span>Outstanding balance</span><strong className={student.balance ? 'student-balance-due' : ''}>{balance}</strong><small>{student.balance === null ? 'Not recorded' : student.balance ? 'Payment required' : 'No balance due'}</small></div><div className="student-stat card"><span>Entry session</span><strong>{display(student.entrySession)}</strong><small>Academic record</small></div></section>
    <div className="student-detail-layout"><div className="student-detail-main">
      <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon"><UserRound size={17}/></span><div><h2>Personal information</h2><p>Identity and contact details on file</p></div></div><dl className="student-detail-grid"><DetailItem label="Full name">{student.name}</DetailItem><DetailItem label="Date of birth">{display(student.dateOfBirth)}</DetailItem><DetailItem label="Gender">{display(student.gender)}</DetailItem><DetailItem label="Email">{student.email ? <a href={`mailto:${student.email}`}><Mail size={14}/>{student.email}</a> : 'Not provided'}</DetailItem><DetailItem label="Phone">{phoneLink(student.phone)}</DetailItem><DetailItem label="Residence">{student.residence ? <span><MapPin size={14}/>{student.residence}</span> : 'Not provided'}</DetailItem></dl></section>
      <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon purple"><BookOpen size={17}/></span><div><h2>Academic information</h2><p>Programme placement and academic support</p></div></div><dl className="student-detail-grid"><DetailItem label="Faculty">{display(student.faculty)}</DetailItem><DetailItem label="Programme">{student.programme}</DetailItem><DetailItem label="Current level">{student.level}</DetailItem><DetailItem label="Entry session">{display(student.entrySession)}</DetailItem><DetailItem label="Academic adviser">{display(student.adviser)}</DetailItem><DetailItem label="Adviser email">{student.adviserEmail ? <a href={`mailto:${student.adviserEmail}`}><Mail size={14}/>{student.adviserEmail}</a> : 'Not provided'}</DetailItem></dl></section>
      <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon green"><ShieldCheck size={17}/></span><div><h2>Attendance summary</h2><p>Completed class attendance for this student</p></div></div>{attendance?.studentNumber !== student.id ? <p>Loading attendance summary…</p> : attendance.error ? <p>{attendance.error}</p> : attendance.summary ? <><div className="student-attendance-summary"><div><span>Classes</span><b>{attendance.summary.totals.classes}</b></div><div><span>Present</span><b>{attendance.summary.totals.present}</b></div><div><span>Late</span><b>{attendance.summary.totals.late}</b></div><div><span>Absent</span><b>{attendance.summary.totals.absent}</b></div><div><span>Attendance rate</span><b>{attendance.summary.totals.percentage}%</b></div></div>{attendance.summary.totals.flagged && <p className="attendance-profile-flag">Attendance needs follow-up based on missed class thresholds.</p>}{attendance.summary.courses.length > 0 && <div className="student-attendance-courses">{attendance.summary.courses.map((course) => <div key={`${course.courseCode}-${course.academicSession}`}><b>{course.courseCode} · {course.courseTitle}</b><span>{course.attended}/{course.classes} attended · {course.percentage}% · {course.absent} absent</span></div>)}</div>}{attendance.summary.recent.length > 0 && <div className="student-attendance-history"><h3>Recent class records</h3>{attendance.summary.recent.map((record, index) => <div key={`${record.date}-${record.course}-${index}`}><span><b>{record.course}</b><small>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(`${record.date}T00:00:00`))} · {record.location}</small></span><span className={`badge ${record.status === 'Present' ? 'success' : record.status === 'Late' ? 'pending' : 'danger'}`}>{record.status}</span></div>)}</div>}<Link className="student-attendance-link" to="/attendance">Open attendance workspace</Link></> : <p>No completed class attendance has been recorded.</p>}</section>
      <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon green"><ShieldCheck size={17}/></span><div><h2>Emergency contact</h2><p>Contact details on file for emergencies</p></div></div><dl className="student-detail-grid"><DetailItem label="Contact name">{display(student.emergencyContactName)}</DetailItem><DetailItem label="Relationship">{display(student.emergencyContactRelationship)}</DetailItem><DetailItem label="Contact phone">{phoneLink(student.emergencyContactPhone)}</DetailItem><DetailItem label="Student status">{student.status}</DetailItem></dl></section>
    </div><aside className="student-detail-aside"><section className="card student-account-card"><div className="student-section-heading"><span className="student-section-icon amber"><CreditCard size={17}/></span><div><h2>Account summary</h2><p>Current student account</p></div></div><div className="student-account-total"><span>Outstanding balance</span><strong>{balance}</strong></div><div className="student-account-row"><span>Tuition status</span><b>{student.balance ? 'Balance due' : 'No balance recorded'}</b></div><div className="student-account-row"><span>Record created</span><b>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(student.createdAt))}</b></div></section></aside></div>
  </div>
}
