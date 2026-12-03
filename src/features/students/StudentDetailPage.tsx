import type { ReactNode } from 'react'
import { ArrowLeft, BookOpen, CalendarDays, Check, ChevronRight, CreditCard, Mail, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { students } from '@/mocks/data'
import type { Student } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import './student-detail.css'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import type { Role } from '@/types'

type ProfileDetails = {
  email: string
  phone: string
  dateOfBirth: string
  gender: string
  faculty: string
  entrySession: string
  cgpa: string
  completedCredits: string
  adviser: string
  adviserEmail: string
  guardian: string
  guardianPhone: string
  residence: string
}

const profileDetails: Record<string, ProfileDetails> = {
  'CHU/24/0381': { email: 'amara.okafor@student.cephas.edu.ng', phone: '+234 803 456 7812', dateOfBirth: '14 March 2004', gender: 'Female', faculty: 'Faculty of Computing', entrySession: '2023/2024', cgpa: '4.21 / 5.00', completedCredits: '72 credits', adviser: 'Dr. Chika Nwosu', adviserEmail: 'c.nwosu@cephas.edu.ng', guardian: 'Ngozi Okafor', guardianPhone: '+234 802 341 2290', residence: 'Amina Hall, Room B214' },
  'CHU/23/1142': { email: 'tunde.adebayo@student.cephas.edu.ng', phone: '+234 806 221 0944', dateOfBirth: '8 September 2003', gender: 'Male', faculty: 'Faculty of Management Sciences', entrySession: '2022/2023', cgpa: '3.84 / 5.00', completedCredits: '96 credits', adviser: 'Prof. Kunle Akinyemi', adviserEmail: 'k.akinyemi@cephas.edu.ng', guardian: 'Bola Adebayo', guardianPhone: '+234 809 441 5280', residence: 'Off campus' },
  'CHU/25/0078': { email: 'zainab.bello@student.cephas.edu.ng', phone: '+234 809 354 1187', dateOfBirth: '22 June 2006', gender: 'Female', faculty: 'Faculty of Health Sciences', entrySession: '2024/2025', cgpa: 'In progress', completedCredits: '18 credits', adviser: 'Dr. Hadiza Sule', adviserEmail: 'h.sule@cephas.edu.ng', guardian: 'Sani Bello', guardianPhone: '+234 803 988 3472', residence: 'Unity Hall, Room C106' },
  'CHU/22/0633': { email: 'chinedu.eze@student.cephas.edu.ng', phone: '+234 805 611 8302', dateOfBirth: '2 February 2002', gender: 'Male', faculty: 'Faculty of Arts and Communication', entrySession: '2021/2022', cgpa: '4.06 / 5.00', completedCredits: '132 credits', adviser: 'Dr. Ifeanyi Obi', adviserEmail: 'i.obi@cephas.edu.ng', guardian: 'Grace Eze', guardianPhone: '+234 807 115 0931', residence: 'Off campus' },
  'CHU/24/0912': { email: 'ifeoma.nwosu@student.cephas.edu.ng', phone: '+234 802 531 7724', dateOfBirth: '19 November 2005', gender: 'Female', faculty: 'Faculty of Social Sciences', entrySession: '2023/2024', cgpa: '3.72 / 5.00', completedCredits: '48 credits', adviser: 'Dr. Chika Nwosu', adviserEmail: 'c.nwosu@cephas.edu.ng', guardian: 'Emeka Nwosu', guardianPhone: '+234 806 702 1109', residence: 'Amina Hall, Room A318' },
  'CHU/23/0720': { email: 'abdulrahman.musa@student.cephas.edu.ng', phone: '+234 804 728 4039', dateOfBirth: '11 May 2003', gender: 'Male', faculty: 'Faculty of Engineering', entrySession: '2022/2023', cgpa: '3.91 / 5.00', completedCredits: '102 credits', adviser: 'Engr. Musa Ibrahim', adviserEmail: 'm.ibrahim@cephas.edu.ng', guardian: 'Aisha Musa', guardianPhone: '+234 812 760 4412', residence: 'Off campus' },
}

const facultyByProgramme: Record<string, string> = {
  'Computer Science': 'Faculty of Computing',
  'Business Administration': 'Faculty of Management Sciences',
  'Nursing Science': 'Faculty of Health Sciences',
  Economics: 'Faculty of Social Sciences',
  'Mass Communication': 'Faculty of Arts and Communication',
  'Electrical Engineering': 'Faculty of Engineering',
}

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return <div className="student-detail-item"><dt>{label}</dt><dd>{children}</dd></div>
}

function recordSlug(id: string) {
  return id.replaceAll('/', '-')
}

export default function StudentDetailPage({ role, actorName = '' }: { role?: Role; actorName?: string }) {
  const { studentId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationState = location.state as { student?: Student } | null
  const student = navigationState?.student ?? students.find((record) => recordSlug(record.id) === studentId)
  const hasTutorAccess = role !== 'Class Tutor' || (student && getAssignedProgrammes(actorName).includes(student.programme))

  if (!student || !hasTutorAccess) {
    return <div className="page student-detail-page"><PageHeading eyebrow="STUDENT DIRECTORY" title="Student record not found" description="This record may have been removed or is not available in the current sample dataset." actions={<button className="button secondary" onClick={() => navigate('/students')}><ArrowLeft size={15}/> Back to students</button>}/></div>
  }

  const details = profileDetails[student.id] ?? {
    email: `${student.name.toLowerCase().replaceAll(' ', '.')}@student.cephas.edu.ng`,
    phone: '+234 800 000 0000',
    dateOfBirth: 'Not provided',
    gender: 'Not provided',
    faculty: facultyByProgramme[student.programme] ?? 'Faculty not assigned',
    entrySession: '2025/2026',
    cgpa: 'In progress',
    completedCredits: 'Not available',
    adviser: 'To be assigned',
    adviserEmail: 'advising@cephas.edu.ng',
    guardian: 'Not provided',
    guardianPhone: 'Not provided',
    residence: 'Not provided',
  }
  const initials = student.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const statusClass = student.status === 'Active' ? 'success' : student.status === 'Pending' ? 'pending' : 'neutral'

  return <div className="page student-detail-page">
    <PageHeading eyebrow="STUDENT PROFILE" title={student.name} description="Student identity, academic standing and account information." actions={<><button className="button secondary" onClick={() => navigate('/students')}><ArrowLeft size={15}/> Student directory</button><button className="button primary" onClick={() => navigate('/students', { state: { editStudent: student } })}>Edit record</button></>} />

    <section className="student-profile-banner card">
      <div className="student-profile-identity"><div className="student-profile-avatar" aria-hidden="true">{initials}</div><div><span className="student-id-label">STUDENT ID</span><h2>{student.id}</h2><div className="student-profile-meta"><span><BookOpen size={14}/>{student.programme}</span><span><ChevronRight size={14}/>{student.level}</span></div></div></div>
      <span className={`badge ${statusClass}`}>{student.status}</span>
    </section>

    <section className="student-detail-stats" aria-label="Academic and account summary">
      <div className="student-stat card"><span>Current GPA</span><strong>{details.cgpa}</strong><small>Academic standing</small></div>
      <div className="student-stat card"><span>Completed credits</span><strong>{details.completedCredits}</strong><small>Degree progress</small></div>
      <div className="student-stat card"><span>Outstanding balance</span><strong className={student.balance ? 'student-balance-due' : ''}>{student.balance ? `₦${student.balance.toLocaleString('en-NG')}` : '₦0'}</strong><small>{student.balance ? 'Payment required' : 'Account clear'}</small></div>
      <div className="student-stat card"><span>Academic session</span><strong>2026/2027</strong><small>First semester</small></div>
    </section>

    <div className="student-detail-layout">
      <div className="student-detail-main">
        <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon"><UserRound size={17}/></span><div><h2>Personal information</h2><p>Identity and contact details on file</p></div></div><dl className="student-detail-grid"><DetailItem label="Full name">{student.name}</DetailItem><DetailItem label="Date of birth">{details.dateOfBirth}</DetailItem><DetailItem label="Gender">{details.gender}</DetailItem><DetailItem label="Email"><a href={`mailto:${details.email}`}><Mail size={14}/>{details.email}</a></DetailItem><DetailItem label="Phone"><a href={`tel:${details.phone.replaceAll(' ', '')}`}><Phone size={14}/>{details.phone}</a></DetailItem><DetailItem label="Residence"><span><MapPin size={14}/>{details.residence}</span></DetailItem></dl></section>

        <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon purple"><BookOpen size={17}/></span><div><h2>Academic information</h2><p>Programme placement and academic support</p></div></div><dl className="student-detail-grid"><DetailItem label="Faculty">{details.faculty}</DetailItem><DetailItem label="Programme">{student.programme}</DetailItem><DetailItem label="Current level">{student.level}</DetailItem><DetailItem label="Entry session">{details.entrySession}</DetailItem><DetailItem label="Academic adviser">{details.adviser}</DetailItem><DetailItem label="Adviser email"><a href={`mailto:${details.adviserEmail}`}><Mail size={14}/>{details.adviserEmail}</a></DetailItem></dl></section>

        <section className="card student-detail-card"><div className="student-section-heading"><span className="student-section-icon green"><ShieldCheck size={17}/></span><div><h2>Emergency contact</h2><p>Contact to reach in case of an emergency</p></div></div><dl className="student-detail-grid"><DetailItem label="Contact name">{details.guardian}</DetailItem><DetailItem label="Relationship">Parent / guardian</DetailItem><DetailItem label="Contact phone"><a href={`tel:${details.guardianPhone.replaceAll(' ', '')}`}><Phone size={14}/>{details.guardianPhone}</a></DetailItem><DetailItem label="Student status">{student.status}</DetailItem></dl></section>
      </div>

      <aside className="student-detail-aside">
        <section className="card student-account-card"><div className="student-section-heading"><span className="student-section-icon amber"><CreditCard size={17}/></span><div><h2>Account summary</h2><p>Current student account</p></div></div><div className="student-account-total"><span>Outstanding balance</span><strong>{student.balance ? `₦${student.balance.toLocaleString('en-NG')}` : '₦0'}</strong></div><div className="student-account-row"><span>Tuition status</span><b className={student.balance ? 'student-balance-due' : 'student-balance-clear'}>{student.balance ? 'Partially paid' : 'Paid'}</b></div><div className="student-account-row"><span>Payment plan</span><b>Standard</b></div></section>

        <section className="card student-activity-card"><div className="student-section-heading"><span className="student-section-icon"><CalendarDays size={17}/></span><div><h2>Recent activity</h2><p>Latest academic updates</p></div></div><div className="student-timeline"><div><i className="complete"><Check size={12}/></i><span><b>Registration reviewed</b><small>First semester · 2026/2027</small><time>28 November 2026</time></span></div><div><i><BookOpen size={12}/></i><span><b>Academic record updated</b><small>{student.level} progression</small><time>16 September 2026</time></span></div><div><i><CreditCard size={12}/></i><span><b>{student.balance ? 'Payment received' : 'Account cleared'}</b><small>{student.balance ? 'Latest tuition instalment' : 'No balance due'}</small><time>12 September 2026</time></span></div></div></section>
      </aside>
    </div>
  </div>
}
