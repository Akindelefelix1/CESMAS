import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, CalendarDays, Check, ClipboardList, CreditCard, FileCheck2, FlaskConical, GraduationCap, Library, MessageCircle, ShieldCheck, Users, Wallet } from 'lucide-react'
import { transactions } from '@/mocks/data'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { academicStructureChangedEvent, academicStructureStorageKey, getAcademicStructure } from '@/features/academics/academic-structure'
import './role-dashboard.css'
import './role-structure-snapshot.css'
import { getAssignedProgrammes } from '@/features/academics/tutor-assignments'
import { getCourseOfferings, getCourseRegistrations } from '@/features/registration/registration-store'
import { students } from '@/mocks/data'
import { loadCurrentStudentRegistrationDashboard, type RegistrationDashboard } from '@/features/registration/registration-api'

type MetricData = { label: string; value: string; note: string; tone: string; icon: ReactNode }
type DashboardLink = { label: string; description: string; path: string; icon: ReactNode }
type QueueItem = { title: string; detail: string; count: string; path: string }
type OperationsProfile = { eyebrow: string; title: string; description: string; metrics: MetricData[]; queueTitle: string; items: QueueItem[]; links: DashboardLink[]; spotlightTitle: string; spotlight: string }

function MetricCard({ metric }: { metric: MetricData }) {
  return <div className="metric-card"><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${metric.tone}`}>{metric.icon}</i></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></div>
}

function QuickLinks({ links, onNavigate }: { links: DashboardLink[]; onNavigate: (path: string) => void }) {
  return <div className="role-quick-links">{links.map((link) => <button className="role-quick-link" key={link.path} onClick={() => onNavigate(link.path)}><i>{link.icon}</i><span><b>{link.label}</b><small>{link.description}</small></span><ArrowRight size={15}/></button>)}</div>
}

function Queue({ title, items, onNavigate }: { title: string; items: QueueItem[]; onNavigate: (path: string) => void }) {
  return <section className="card role-queue"><div className="card-head"><div><h2>{title}</h2><p>Priority work for your role</p></div></div>{items.map((item) => <button className="attention-row" key={item.title} onClick={() => onNavigate(item.path)}><i><ClipboardList size={15}/></i><span><b>{item.title}</b><small>{item.detail}</small></span><strong>{item.count}</strong><ArrowRight size={15}/></button>)}</section>
}

function useAcademicStructureSnapshot() {
  const [structure, setStructure] = useState(getAcademicStructure)
  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (event.key === academicStructureStorageKey) setStructure(getAcademicStructure()) }
    const changed = () => setStructure(getAcademicStructure())
    window.addEventListener('storage', refresh)
    window.addEventListener(academicStructureChangedEvent, changed)
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener(academicStructureChangedEvent, changed) }
  }, [])
  return structure
}

const operationsProfiles: Partial<Record<Role, OperationsProfile>> = {
  Registrar: {
    eyebrow: 'REGISTRY WORKSPACE', title: 'Registrar overview', description: 'Admissions, registration and academic records that need registry attention.',
    metrics: [{ label: 'Applications received', value: '2,840', note: '2026/2027 cycle', tone: 'blue', icon: <Users size={16}/> }, { label: 'Awaiting review', value: '128', note: 'across admission stages', tone: 'amber', icon: <ClipboardList size={16}/> }, { label: 'Registration complete', value: '14,208', note: '77% of enrolled students', tone: 'green', icon: <Check size={16}/> }, { label: 'Result batches', value: '18', note: 'awaiting approval', tone: 'purple', icon: <FileCheck2 size={16}/> }],
    queueTitle: 'Registry work queue', items: [{ title: 'Applications awaiting review', detail: 'Verify documents and record admission decisions', count: '12', path: '/admissions' }, { title: 'Registration exceptions', detail: 'Adviser review required', count: '38', path: '/registration' }, { title: 'Result batches for approval', detail: 'Department submissions', count: '18', path: '/results' }],
    links: [{ label: 'Admissions', description: 'Review applicant decisions', path: '/admissions', icon: <Users size={17}/> }, { label: 'Student records', description: 'Find and update student details', path: '/students', icon: <GraduationCap size={17}/> }, { label: 'Academic calendar', description: 'Review dates and deadlines', path: '/calendar', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Next registry milestone', spotlight: 'Course registration closes today at 5:00 PM. Review outstanding exceptions before the deadline.',
  },
  'Vice Chancellor': {
    eyebrow: 'EXECUTIVE VIEW', title: 'University at a glance', description: 'Institution-wide performance, current priorities and decisions requiring executive attention.',
    metrics: [{ label: 'Total students', value: '18,426', note: '+8.2% vs last session', tone: 'blue', icon: <GraduationCap size={16}/> }, { label: 'Fee collection', value: '₦842.6m', note: '68% of billed fees', tone: 'green', icon: <Wallet size={16}/> }, { label: 'Applications', value: '2,840', note: '2026/2027 cycle', tone: 'amber', icon: <Users size={16}/> }, { label: 'Open priorities', value: '14', note: 'across 5 work areas', tone: 'purple', icon: <ArrowUpRight size={16}/> }],
    queueTitle: 'Executive priorities', items: [{ title: 'Semester performance report', detail: 'Review enrolment and fee collection', count: '1', path: '/reports' }, { title: 'Quality review readiness', detail: 'Four programme reviews this year', count: '4', path: '/quality' }, { title: 'Research grant decisions', detail: 'Institutional applications under review', count: '28', path: '/research' }],
    links: [{ label: 'Executive reports', description: 'Institutional performance and trends', path: '/reports', icon: <FileCheck2 size={17}/> }, { label: 'Finance overview', description: 'Collections and outstanding fees', path: '/finance', icon: <Wallet size={17}/> }, { label: 'Academic calendar', description: 'Upcoming institutional milestones', path: '/calendar', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Current session', spotlight: 'First semester 2026/2027 is in week 11 of 15. Senate results review is scheduled for tomorrow at 10:30 AM.',
  },
  Dean: {
    eyebrow: 'FACULTY WORKSPACE', title: 'Faculty overview', description: 'Monitor faculty enrolment, teaching activity and approvals across your schools.',
    metrics: [{ label: 'Faculty students', value: '4,280', note: 'across 6 departments', tone: 'blue', icon: <GraduationCap size={16}/> }, { label: 'Courses this semester', value: '86', note: 'across 3 schools', tone: 'purple', icon: <BookOpen size={16}/> }, { label: 'Results awaiting review', value: '12', note: 'department submissions', tone: 'amber', icon: <FileCheck2 size={16}/> }],
    queueTitle: 'Faculty approvals', items: [{ title: 'Result batches', detail: 'Review department submissions', count: '12', path: '/results' }, { title: 'Accreditation evidence', detail: 'Two programmes need updated evidence', count: '2', path: '/quality' }, { title: 'Adviser exceptions', detail: 'Registration cases from your faculty', count: '18', path: '/registration' }],
    links: [{ label: 'Faculty academics', description: 'Programmes and courses', path: '/academics', icon: <BookOpen size={17}/> }, { label: 'Student directory', description: 'Faculty enrolment and status', path: '/students', icon: <Users size={17}/> }, { label: 'Quality & accreditation', description: 'Track standards and evidence', path: '/quality', icon: <BadgeCheck size={17}/> }],
    spotlightTitle: 'Faculty activity', spotlight: '86 course spaces are active this semester. The next faculty board review is scheduled for 5 December.',
  },
  HOD: {
    eyebrow: 'DEPARTMENT WORKSPACE', title: 'Department overview', description: 'Keep teaching, attendance and result workflows moving across your department.',
    metrics: [{ label: 'Department students', value: '1,240', note: 'across 18 programmes', tone: 'blue', icon: <Users size={16}/> }, { label: 'Classes today', value: '12', note: '3 registers not submitted', tone: 'purple', icon: <BookOpen size={16}/> }, { label: 'Results to approve', value: '6', note: 'department review', tone: 'amber', icon: <FileCheck2 size={16}/> }],
    queueTitle: 'Department actions', items: [{ title: 'Attendance registers', detail: 'Follow up on missing class records', count: '3', path: '/attendance' }, { title: 'Result submissions', detail: 'Review before faculty approval', count: '6', path: '/results' }, { title: 'Registration exceptions', detail: 'Resolve course prerequisites', count: '8', path: '/registration' }],
    links: [{ label: 'Teaching spaces', description: 'Courses and learning materials', path: '/teaching', icon: <BookOpen size={17}/> }, { label: 'Attendance', description: 'Class registers and follow-ups', path: '/attendance', icon: <Check size={17}/> }, { label: 'Examinations', description: 'Department schedules', path: '/examinations', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Teaching week', spotlight: '12 classes are scheduled today. Check the attendance workspace for registers awaiting lecturer submission.',
  },
  Lecturer: {
    eyebrow: 'TEACHING WORKSPACE', title: 'Lecturer dashboard', description: 'Your courses, upcoming classes and teaching tasks for this semester.',
    metrics: [{ label: 'My courses', value: '4', note: 'this semester', tone: 'blue', icon: <BookOpen size={16}/> }, { label: 'Students enrolled', value: '286', note: 'across all courses', tone: 'purple', icon: <Users size={16}/> }, { label: 'Registers due', value: '2', note: 'today', tone: 'amber', icon: <ClipboardList size={16}/> }],
    queueTitle: 'Teaching tasks', items: [{ title: 'Submit attendance', detail: 'CSC 301 and CSC 402', count: '2', path: '/attendance' }, { title: 'Enter examination results', detail: 'First semester submissions', count: '1', path: '/results' }, { title: 'Prepare course materials', detail: 'Teaching spaces for this week', count: '4', path: '/teaching' }],
    links: [{ label: 'My course spaces', description: 'Materials and submissions', path: '/teaching', icon: <BookOpen size={17}/> }, { label: 'Office hours', description: 'Publish availability for students', path: '/office-hours', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Next class', spotlight: 'CSC 301 Data Structures is scheduled today at 1:00 PM in Lecture Theatre 2.',
  },
  'Class Tutor': {
    eyebrow: 'COHORT TEACHING', title: 'Class tutor dashboard', description: 'Schedule cohort classes, track attendance and follow up on student learning activities.',
    metrics: [{ label: 'Assigned cohort', value: '300 Level', note: 'Computer Science', tone: 'blue', icon: <Users size={16}/> }, { label: 'Classes this week', value: '8', note: '2 need scheduling', tone: 'purple', icon: <BookOpen size={16}/> }, { label: 'Attendance follow-ups', value: '3', note: 'students to check in with', tone: 'amber', icon: <ClipboardList size={16}/> }, { label: 'Pending approvals', value: '1', note: 'class schedule awaiting admin', tone: 'green', icon: <CalendarDays size={16}/> }],
    queueTitle: 'Cohort actions', items: [{ title: 'Schedule a cohort class', detail: 'Submit a class time for administrator approval', count: 'Create', path: '/calendar' }, { title: 'Attendance follow-ups', detail: 'Review cohort attendance and absences', count: '3', path: '/attendance' }, { title: 'Teaching materials', detail: 'Prepare and share course resources', count: '4', path: '/teaching' }],
    links: [{ label: 'Cohort calendar', description: 'Schedule classes and review approvals', path: '/calendar', icon: <CalendarDays size={17}/> }, { label: 'Student directory', description: 'View students in your cohort', path: '/students', icon: <Users size={17}/> }, { label: 'Attendance', description: 'Take registers and follow up', path: '/attendance', icon: <Check size={17}/> }],
    spotlightTitle: 'Class scheduling', spotlight: 'Class schedules are sent to the administrator for approval. Students in the selected cohort are notified after approval.',
  },
  'Course Adviser': {
    eyebrow: 'STUDENT ADVISING', title: 'Adviser dashboard', description: 'Support advisees with course registration, progress checks and academic guidance.',
    metrics: [{ label: 'My advisees', value: '84', note: 'across 3 cohorts', tone: 'blue', icon: <Users size={16}/> }, { label: 'Registrations to review', value: '18', note: 'this week', tone: 'amber', icon: <ClipboardList size={16}/> }, { label: 'At-risk follow-ups', value: '6', note: 'attendance or progress', tone: 'purple', icon: <ShieldCheck size={16}/> }],
    queueTitle: 'Adviser follow-ups', items: [{ title: 'Registration approvals', detail: 'Check course load and prerequisites', count: '18', path: '/registration' }, { title: 'Students needing support', detail: 'Attendance and progress follow-ups', count: '6', path: '/students' }, { title: 'Transcript requests', detail: 'Advisee academic records', count: '4', path: '/results' }],
    links: [{ label: 'Advisee directory', description: 'Search student records', path: '/students', icon: <Users size={17}/> }, { label: 'Course registration', description: 'Review submitted plans', path: '/registration', icon: <ClipboardList size={17}/> }, { label: 'Office hours', description: 'Set advising availability', path: '/office-hours', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Registration window', spotlight: 'Course registration closes today at 5:00 PM. Prioritize submitted plans with prerequisite exceptions.',
  },
  'HR Officer': {
    eyebrow: 'PEOPLE OPERATIONS', title: 'HR dashboard', description: 'Open the connected Cephas HR system for workforce operations.',
    metrics: [{ label: 'Human resources', value: 'Connected', note: 'Cephas HR workspace', tone: 'blue', icon: <Users size={16}/> }],
    queueTitle: 'Human resources workspace', items: [{ title: 'Open Cephas HR', detail: 'Staff records, leave, payroll and recruitment', count: 'Open', path: '/hr' }],
    links: [{ label: 'Cephas HR workspace', description: 'Manage staff and people operations', path: '/hr', icon: <Users size={17}/> }, { label: 'Announcements', description: 'Review institution notices', path: '/communication', icon: <MessageCircle size={17}/> }],
    spotlightTitle: 'Connected HR system', spotlight: 'Staff records and human resources workflows are managed in Cephas HR.',
  },
  Librarian: {
    eyebrow: 'LIBRARY SERVICES', title: 'Library dashboard', description: 'Monitor loans, catalogue activity and access to learning resources.',
    metrics: [{ label: 'Catalogue records', value: '24,680', note: 'books and journals', tone: 'blue', icon: <Library size={16}/> }, { label: 'Digital resources', value: '1,284', note: 'available online', tone: 'purple', icon: <BookOpen size={16}/> }, { label: 'Overdue returns', value: '38', note: 'follow-up needed', tone: 'amber', icon: <ClipboardList size={16}/> }],
    queueTitle: 'Library follow-ups', items: [{ title: 'Overdue returns', detail: 'Send reminders to borrowers', count: '38', path: '/library' }, { title: 'New catalogue records', detail: 'Review recently added resources', count: '24', path: '/library' }, { title: 'Course reading lists', detail: 'Check teaching space links', count: '12', path: '/teaching' }],
    links: [{ label: 'E-Library catalogue', description: 'Search and manage resources', path: '/library', icon: <Library size={17}/> }, { label: 'Teaching resources', description: 'Course reading lists', path: '/teaching', icon: <BookOpen size={17}/> }, { label: 'Academic calendar', description: 'Library service dates', path: '/calendar', icon: <CalendarDays size={17}/> }],
    spotlightTitle: 'Digital access', spotlight: '1,284 digital resources are available to students and staff through the library workspace.',
  },
  'Research Officer': {
    eyebrow: 'RESEARCH SERVICES', title: 'Research dashboard', description: 'Track projects, grant applications and research outputs across the institution.',
    metrics: [{ label: 'Active projects', value: '146', note: 'across 8 faculties', tone: 'blue', icon: <FlaskConical size={16}/> }, { label: 'Grant applications', value: '28', note: 'under review', tone: 'amber', icon: <FileCheck2 size={16}/> }, { label: 'Publications', value: '212', note: 'this academic year', tone: 'green', icon: <BookOpen size={16}/> }],
    queueTitle: 'Research office queue', items: [{ title: 'Grant applications', detail: 'Check eligibility and review status', count: '28', path: '/research' }, { title: 'Project progress updates', detail: 'Quarterly submissions due', count: '14', path: '/research' }, { title: 'Research output report', detail: 'Prepare the current session summary', count: '1', path: '/reports' }],
    links: [{ label: 'Research projects', description: 'Projects, grants and supervisors', path: '/research', icon: <FlaskConical size={17}/> }, { label: 'Institutional reports', description: 'Research and funding trends', path: '/reports', icon: <FileCheck2 size={17}/> }, { label: 'E-Library', description: 'Research resources and journals', path: '/library', icon: <Library size={17}/> }],
    spotlightTitle: 'Grant review cycle', spotlight: '28 grant applications are under review. The next internal review panel meets on 5 December.',
  },
  'QA Officer': {
    eyebrow: 'QUALITY ASSURANCE', title: 'Quality dashboard', description: 'Monitor programme readiness, evidence gaps and upcoming accreditation reviews.',
    metrics: [{ label: 'Programmes tracked', value: '32', note: 'across 8 faculties', tone: 'blue', icon: <BadgeCheck size={16}/> }, { label: 'Evidence complete', value: '78%', note: 'institution average', tone: 'green', icon: <Check size={16}/> }, { label: 'Upcoming reviews', value: '4', note: 'within 12 months', tone: 'amber', icon: <CalendarDays size={16}/> }],
    queueTitle: 'Quality assurance queue', items: [{ title: 'Evidence gaps', detail: 'Update programme documentation', count: '7', path: '/quality' }, { title: 'Upcoming programme reviews', detail: 'Prepare readiness plans', count: '4', path: '/quality' }, { title: 'Results quality check', detail: 'Review outstanding batch approvals', count: '18', path: '/results' }],
    links: [{ label: 'Accreditation workspace', description: 'Evidence and readiness tracking', path: '/quality', icon: <BadgeCheck size={17}/> }, { label: 'Academic structure', description: 'Programme and course records', path: '/academics', icon: <GraduationCap size={17}/> }, { label: 'Quality reports', description: 'Review institutional measures', path: '/reports', icon: <FileCheck2 size={17}/> }],
    spotlightTitle: 'Upcoming accreditation', spotlight: 'Four programme reviews are scheduled within the next 12 months. Begin with the programmes that have evidence gaps.',
  },
  'ICT Administrator': {
    eyebrow: 'PLATFORM OPERATIONS', title: 'ICT operations dashboard', description: 'Service health, access requests and platform activity across the institution.',
    metrics: [{ label: 'Services operational', value: '24/24', note: 'all systems available', tone: 'green', icon: <Check size={16}/> }, { label: 'Access requests', value: '12', note: 'awaiting review', tone: 'amber', icon: <ShieldCheck size={16}/> }, { label: 'Active users', value: '18,426', note: 'current session', tone: 'blue', icon: <Users size={16}/> }],
    queueTitle: 'ICT operations queue', items: [{ title: 'Access requests', detail: 'Review account and role changes', count: '12', path: '/administration' }, { title: 'Platform audit events', detail: 'Check recent administrative activity', count: '284', path: '/administration' }, { title: 'Service communications', detail: 'Review institution-wide notices', count: '3', path: '/communication' }],
    links: [{ label: 'Administration', description: 'Accounts and access controls', path: '/administration', icon: <ShieldCheck size={17}/> }, { label: 'Service reports', description: 'Operational and usage summaries', path: '/reports', icon: <FileCheck2 size={17}/> }, { label: 'Announcements', description: 'Institution service notices', path: '/communication', icon: <MessageCircle size={17}/> }],
    spotlightTitle: 'Service health', spotlight: 'All 24 monitored platform services are operational. Review the audit log for recent access changes.',
  },
}

function OperationsDashboard({ profile, actorName, onNavigate }: { profile: OperationsProfile; actorName: string; onNavigate: (path: string) => void }) {
  const structure = useAcademicStructureSnapshot()
  const faculties = structure.units.filter((unit) => unit.type.trim().toLowerCase() === 'faculty').length
  const isClassTutor = profile.title === 'Class tutor dashboard'
  const assignedProgrammes = isClassTutor ? getAssignedProgrammes(actorName) : []
  const assignedCourses = isClassTutor ? getCourseOfferings().filter((course) => assignedProgrammes.includes(course.programme)) : []
  const assignedCourseIds = new Set(assignedCourses.map((course) => course.id))
  const assignedRegistrations = isClassTutor ? getCourseRegistrations().filter((registration) => assignedProgrammes.includes(registration.programme) && assignedCourseIds.has(registration.courseId)) : []
  const assignedStudents = isClassTutor ? students.filter((student) => assignedProgrammes.includes(student.programme)).length : 0
  const metrics = isClassTutor ? [
    { label: 'Assigned programmes', value: String(assignedProgrammes.length), note: assignedProgrammes.join(', ') || 'No assignment configured', tone: 'blue', icon: <GraduationCap size={16}/> },
    { label: 'Courses in scope', value: String(assignedCourses.length), note: 'across assigned programmes', tone: 'purple', icon: <BookOpen size={16}/> },
    { label: 'Students in scope', value: String(assignedStudents), note: 'in the student directory', tone: 'green', icon: <Users size={16}/> },
    { label: 'Course enrolments', value: String(assignedRegistrations.length), note: 'approved and pending registrations', tone: 'amber', icon: <ClipboardList size={16}/> },
  ] : profile.metrics
  return <div className="page role-dashboard"><PageHeading eyebrow={profile.eyebrow} title={profile.title} description={isClassTutor ? assignedProgrammes.length ? `Your teaching workspace is limited to ${assignedProgrammes.join(', ')}.` : 'No programmes are assigned to your profile yet. Ask an administrator to configure your teaching assignment.' : profile.description} actions={<button className="button secondary" onClick={() => onNavigate(profile.links[0]!.path)}>Open workspace <ArrowRight size={14}/></button>}/><section className="metric-grid role-metrics">{metrics.map((metric) => <MetricCard key={metric.label} metric={metric}/>)}</section>{!isClassTutor && <section className="card role-structure-snapshot"><div><h2>Institution academic structure</h2><p>Current organization totals</p></div><div className="role-structure-counts"><span><b>{faculties}</b> Faculties</span><span><b>{structure.departments.length}</b> Departments</span><span><b>{structure.programmes.length}</b> Programmes</span><span><b>{structure.units.length - faculties}</b> Other units</span></div></section>}<section className="role-dashboard-grid"><Queue title={profile.queueTitle} items={profile.items} onNavigate={onNavigate}/><div className="role-dashboard-side"><section className="card role-spotlight"><span className="role-spotlight-icon"><ShieldCheck size={17}/></span><div><h2>{profile.spotlightTitle}</h2><p>{isClassTutor ? 'Only students, courses, enrolments and attendance from your assigned programmes are available in your workspaces.' : profile.spotlight}</p></div></section><section className="card role-links-card"><div className="card-head"><div><h2>Quick access</h2><p>Common {profile.eyebrow.toLowerCase()} tasks</p></div></div><QuickLinks links={profile.links} onNavigate={onNavigate}/></section></div></section></div>
}

function PortalDashboard({ role, actorName, onNavigate }: { role: 'Student' | 'Parent / Sponsor' | 'Alumnus'; actorName: string; onNavigate: (path: string) => void }) {
  const student = role === 'Student'
  const [studentSummary, setStudentSummary] = useState<RegistrationDashboard | null>(null)
  const [studentSummaryError, setStudentSummaryError] = useState('')
  useEffect(() => {
    if (!student) return
    let active = true
    void loadCurrentStudentRegistrationDashboard().then((summary) => { if (active) { setStudentSummary(summary); setStudentSummaryError('') } }).catch((cause: unknown) => { if (active) setStudentSummaryError(cause instanceof Error ? cause.message : 'Could not load your student overview.') })
    return () => { active = false }
  }, [student])
  const sponsor = role === 'Parent / Sponsor'
  const metrics: MetricData[] = student ? [
    { label: 'Registered courses', value: studentSummary ? String(studentSummary.registrations.length) : '—', note: studentSummary ? studentSummary.currentSession + ' · First semester' : 'Current academic session', tone: 'blue', icon: <BookOpen size={16}/> },
    { label: 'Registered credits', value: studentSummary ? String(studentSummary.summary.totalCredits) : '—', note: 'First semester', tone: 'green', icon: <Check size={16}/> },
    { label: 'Student record', value: studentSummary?.student?.status ?? (studentSummaryError ? 'Unavailable' : 'Loading'), note: studentSummary?.student ? studentSummary.student.programme + (studentSummary.student.level ? ' · ' + studentSummary.student.level : '') : studentSummaryError || 'Loading your institution record', tone: 'purple', icon: <GraduationCap size={16}/> },
    { label: 'Available courses', value: studentSummary ? String(studentSummary.offerings.length) : '—', note: 'Open for registration', tone: 'purple', icon: <GraduationCap size={16}/> },
  ] : sponsor ? [
    { label: 'Linked student', value: 'Amara Okafor', note: 'Computer Science · 300 Level', tone: 'blue', icon: <GraduationCap size={16}/> },
    { label: 'Current term balance', value: '₦85,000', note: 'no overdue charges', tone: 'amber', icon: <Wallet size={16}/> },
    { label: 'Payments this session', value: '₦450,000', note: '2 successful payments', tone: 'green', icon: <CreditCard size={16}/> },
  ] : [
    { label: 'Alumni profile', value: 'Verified', note: 'Class of 2022 · Computing', tone: 'green', icon: <BadgeCheck size={16}/> },
    { label: 'Transcript requests', value: '1', note: 'ready to submit', tone: 'blue', icon: <FileCheck2 size={16}/> },
    { label: 'Alumni events', value: '3', note: 'upcoming this term', tone: 'purple', icon: <CalendarDays size={16}/> },
  ]
  const title = student ? 'My learning dashboard' : sponsor ? 'Student account overview' : 'Alumni dashboard'
  const description = student ? 'Welcome, ' + actorName + '. Your course registration, results, attendance and student services are available here.' : sponsor ? 'A clear view of your linked student’s fees, key dates and payment activity.' : 'Keep your alumni profile, academic documents and university connections up to date.'
  const links: DashboardLink[] = student ? [
    { label: 'Course registration', description: 'Review your semester course plan', path: '/registration', icon: <ClipboardList size={17}/> },
    { label: 'Results & transcripts', description: 'Check published results', path: '/results', icon: <FileCheck2 size={17}/> },
  ] : sponsor ? [
    { label: 'Fee statement', description: 'Review charges and payments', path: '/finance', icon: <CreditCard size={17}/> },
    { label: 'Academic calendar', description: 'See important term dates', path: '/calendar', icon: <CalendarDays size={17}/> },
    { label: 'Academic record', description: 'View linked student results', path: '/results', icon: <FileCheck2 size={17}/> },
  ] : [
    { label: 'Transcript services', description: 'Start a transcript request', path: '/results', icon: <FileCheck2 size={17}/> },
    { label: 'E-Library', description: 'Access alumni learning resources', path: '/library', icon: <Library size={17}/> },
    { label: 'Alumni news', description: 'Read university announcements', path: '/communication', icon: <MessageCircle size={17}/> },
  ]
  const items: QueueItem[] = student ? [
    { title: 'Review course registration', detail: 'View your selected courses and their approval status', count: 'Open', path: '/registration' },
    { title: 'Check published results', detail: 'See results released by your institution', count: 'Open', path: '/results' },
    { title: 'View academic calendar', detail: 'Check dates and institution announcements', count: 'Open', path: '/calendar' },
  ] : sponsor ? [
    { title: 'Tuition instalment', detail: 'Balance due 15 December 2026', count: '₦85k', path: '/finance' },
    { title: 'Semester progress', detail: 'Week 11 of 15 · First semester', count: '73%', path: '/calendar' },
    { title: 'Latest payment', detail: 'Tuition payment received 28 November', count: 'Paid', path: '/finance' },
  ] : [
    { title: 'Alumni networking evening', detail: 'Main campus · 12 December 2026', count: '12 Dec', path: '/calendar' },
    { title: 'Request an official transcript', detail: 'Prepare a digital copy for your records', count: 'Start', path: '/results' },
    { title: 'Alumni community update', detail: 'New research and campus news', count: 'New', path: '/communication' },
  ]
  return <div className="page role-dashboard portal-dashboard"><PageHeading eyebrow={student ? 'STUDENT PORTAL' : sponsor ? 'PARENT & SPONSOR PORTAL' : 'ALUMNI PORTAL'} title={title} description={description} actions={<button className="button primary" onClick={() => onNavigate(links[0]!.path)}>{student ? 'Open my courses' : sponsor ? 'View fee statement' : 'Manage alumni profile'} <ArrowRight size={14}/></button>}/><section className="metric-grid role-metrics">{metrics.map((metric) => <MetricCard key={metric.label} metric={metric}/>)}</section><section className="role-dashboard-grid"><Queue title={student ? 'My next steps' : sponsor ? 'Linked student updates' : 'Alumni services'} items={items} onNavigate={onNavigate}/><section className="card role-links-card"><div className="card-head"><div><h2>{student ? 'My study tools' : sponsor ? 'Family account' : 'Stay connected'}</h2><p>{student ? 'Learning and support in one place' : sponsor ? 'Student services and account access' : 'Useful services for graduates'}</p></div></div><QuickLinks links={links} onNavigate={onNavigate}/></section></section></div>
}

function ApplicantDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const applicant = getApplicantSession()
  const status = applicant?.status ?? 'Under review'
  const offered = status === 'Offer issued' || status === 'Accepted'
  const currentStage = status === 'Payment required' ? 'Application fee payment' : status === 'Documents needed' ? 'Documents required' : status === 'Under review' ? 'Application review' : status === 'Offer issued' ? 'Admission offer' : status === 'Accepted' ? 'Admission accepted' : 'Decision complete'
  const progress = status === 'Accepted' || status === 'Declined' ? 100 : status === 'Offer issued' ? 85 : status === 'Documents needed' ? 45 : status === 'Payment required' ? 30 : 68
  const statusTone = offered ? 'success' : status === 'Under review' || status === 'Payment required' ? 'pending' : 'neutral'
  const links: DashboardLink[] = [
    { label: 'My application', description: 'Review your submitted details', path: '/my-application', icon: <FileCheck2 size={17}/> },
    { label: 'Application progress', description: 'Check review and document status', path: '/my-application', icon: <ClipboardList size={17}/> },
    { label: 'Important dates', description: 'View admissions deadlines', path: '/calendar', icon: <CalendarDays size={17}/> },
  ]
  return <div className="page role-dashboard applicant-dashboard"><PageHeading eyebrow="APPLICANT PORTAL" title="Your application" description={applicant ? `Welcome back, ${applicant.name}. Follow your ${applicant.programme} application progress.` : 'Follow your admission progress and keep your application details up to date.'} actions={<button className="button primary" onClick={() => onNavigate('/my-application')}>View application <ArrowRight size={14}/></button>}/><section className="applicant-status-card card"><div className="applicant-status-copy"><span className={`badge ${statusTone}`}>{status}</span><h2>{currentStage}</h2><p>{applicant ? `${applicant.programme} · ${applicant.cycleTitle}` : 'Computer Science · 2026/2027 admission cycle'}</p><div className="applicant-progress" role="progressbar" aria-label="Application progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: `${progress}%` }}/></div><small>{status === 'Accepted' ? 'Admission accepted · student access active' : status === 'Declined' ? 'Decision complete' : status === 'Offer issued' ? 'Offer issued · response required' : status === 'Documents needed' ? 'Action required · submit requested documents' : status === 'Payment required' ? `Pay ${applicant?.currency ?? 'NGN'} ${(applicant?.feeAmount ?? 0).toLocaleString('en-NG')} to submit your application` : 'Application under review'}</small></div><div className="applicant-step-list"><div className={status === 'Payment required' ? 'current' : 'complete'}>{status === 'Payment required' ? <span>1</span> : <Check size={15}/>}<span><b>Application fee</b><small>{status === 'Payment required' ? 'Payment required' : applicant?.feeStatus === 'Paid' ? 'Paid' : 'No fee required'}</small></span></div><div className={status === 'Documents needed' ? 'current' : status === 'Payment required' ? '' : 'complete'}>{status === 'Documents needed' || status === 'Payment required' ? <span>2</span> : <Check size={15}/>}<span><b>Initial screening</b><small>{status === 'Payment required' ? 'Begins after payment' : status === 'Documents needed' ? 'Documents requested' : 'Completed'}</small></span></div><div className={status === 'Under review' ? 'current' : 'complete'}>{status === 'Under review' ? <span>3</span> : <Check size={15}/>}<span><b>Admissions review</b><small>{status === 'Under review' ? 'In progress' : 'Review updated'}</small></span></div><div className={offered || status === 'Declined' ? 'complete' : ''}>{offered || status === 'Declined' ? <Check size={15}/> : <span>4</span>}<span><b>Admission decision</b><small>{status === 'Accepted' ? 'Accepted · student access active' : status === 'Offer issued' ? 'Offer is ready' : status === 'Declined' ? 'Decision complete' : 'Decision pending'}</small></span></div></div></section><section className="role-dashboard-grid"><Queue title="Application checklist" items={[{ title: 'Application status', detail: applicant ? `Current stage: ${currentStage}` : 'Your application is with the admissions team', count: status, path: '/my-application' }, { title: 'Review your submitted details', detail: 'Check your contact and programme information', count: 'View', path: '/my-application' }]} onNavigate={onNavigate}/><section className="card role-links-card"><div className="card-head"><div><h2>Applicant resources</h2><p>Application support and key dates</p></div></div><QuickLinks links={links} onNavigate={onNavigate}/></section></section></div>
}

function FinanceDashboard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const links: DashboardLink[] = [
    { label: 'Transactions & invoices', description: 'Review payment activity', path: '/finance', icon: <CreditCard size={17}/> },
    { label: 'Finance reports', description: 'Collection and reconciliation', path: '/reports', icon: <FileCheck2 size={17}/> },
    { label: 'Academic deadlines', description: 'Upcoming billing milestones', path: '/calendar', icon: <CalendarDays size={17}/> },
  ]
  return <div className="page role-dashboard finance-dashboard"><PageHeading eyebrow="BURSAR WORKSPACE" title="Finance dashboard" description="Collections, outstanding balances and reconciliation activity for the current session." actions={<button className="button primary" onClick={() => onNavigate('/finance')}>Open finance <ArrowRight size={14}/></button>}/><section className="metric-grid role-metrics">{[
    { label: 'Collected this session', value: '₦842.6m', note: '68% of ₦1.2bn billed', tone: 'green', icon: <Wallet size={16}/> },
    { label: 'Outstanding fees', value: '₦364.2m', note: 'across 6,214 students', tone: 'amber', icon: <CreditCard size={16}/> },
    { label: 'Transactions', value: '12,840', note: '+11.2% this semester', tone: 'blue', icon: <ArrowUpRight size={16}/> },
    { label: 'Reconciliation', value: '98.4%', note: 'matched payments', tone: 'purple', icon: <Check size={16}/> },
  ].map((metric) => <MetricCard key={metric.label} metric={metric}/>)}</section><section className="finance-dashboard-grid"><div className="card finance-progress-card"><div className="card-head"><div><h2>Collection progress</h2><p>First semester 2026/2027</p></div><button className="text-link" onClick={() => onNavigate('/finance')}>View finance <ArrowRight size={14}/></button></div><div className="finance-progress-value"><b>₦842.6m</b><span>of ₦1.2bn billed</span></div><div className="finance-progress-track"><i style={{ width: '68%' }}/></div><div className="finance-progress-legend"><span>68% collected</span><span>32% outstanding</span></div><div className="finance-summary-list"><div><span>Successful payments</span><b>10,982</b></div><div><span>Pending reconciliation</span><b>206</b></div><div><span>Invoices awaiting payment</span><b>1,652</b></div></div></div><section className="card role-links-card"><div className="card-head"><div><h2>Finance workspace</h2><p>Common Bursar tasks</p></div></div><QuickLinks links={links} onNavigate={onNavigate}/></section></section><section className="card directory finance-recent"><div className="directory-head"><div><h2>Recent transactions</h2><p>Latest payments and invoices</p></div><button className="text-link" onClick={() => onNavigate('/finance')}>View all <ArrowRight size={14}/></button></div><div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>PAYMENT FOR</th><th>AMOUNT</th><th>STATUS</th><th>TIME</th></tr></thead><tbody>{transactions.slice(0, 5).map((transaction) => <tr key={transaction.id}><td><b>{transaction.name}</b><small>{transaction.id}</small></td><td>{transaction.purpose}</td><td className="amount">₦{transaction.amount.toLocaleString('en-NG')}</td><td><span className={`badge ${transaction.status === 'Successful' ? 'success' : 'pending'}`}>{transaction.status}</span></td><td className="muted">{transaction.time}</td></tr>)}</tbody></table></div></section></div>
}

export function RoleDashboard({ role, actorName = role, onNavigate }: { role: Role; actorName?: string; onNavigate: (path: string) => void }) {
  if (role === 'Student' || role === 'Parent / Sponsor' || role === 'Alumnus') return <PortalDashboard role={role} actorName={actorName} onNavigate={onNavigate}/>
  if (role === 'Applicant') return <ApplicantDashboard onNavigate={onNavigate}/>
  if (role === 'Finance Officer' || role === 'Bursar') return <FinanceDashboard onNavigate={onNavigate}/>
  const profile = operationsProfiles[role]
  if (profile) return <OperationsDashboard profile={profile} actorName={actorName} onNavigate={onNavigate}/>
  return <OperationsDashboard profile={operationsProfiles.Registrar!} actorName={actorName} onNavigate={onNavigate}/>
}
