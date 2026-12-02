import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, BookOpen, CalendarDays, Check, ClipboardCheck, FileCheck2, Phone, UserRound } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { applicants } from '@/mocks/data'
import type { Applicant } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { getApplicantSession } from './applicant-auth'
import './application-detail.css'

type ApplicantDetails = { email: string; phone: string; previousSchool: string; qualification: string; entryYear: string; guardian: string; guardianPhone: string }

const applicantDetails: Record<string, ApplicantDetails> = {
  'APP/26/01834': { email: 'mariam.yusuf@email.com', phone: '+234 803 441 8290', previousSchool: 'Federal Government College, Ilorin', qualification: 'WAEC · 8 credits', entryYear: '2026/2027', guardian: 'Amina Yusuf', guardianPhone: '+234 809 811 4322' },
  'APP/26/01792': { email: 'oluwaseun.balogun@email.com', phone: '+234 806 522 1941', previousSchool: 'Lagos State Senior College', qualification: 'WAEC · 7 credits', entryYear: '2026/2027', guardian: 'Tunde Balogun', guardianPhone: '+234 802 911 0327' },
  'APP/26/01711': { email: 'chisom.umeh@email.com', phone: '+234 809 541 3370', previousSchool: 'Queens College, Enugu', qualification: 'WAEC · 9 credits', entryYear: '2026/2027', guardian: 'Ngozi Umeh', guardianPhone: '+234 805 204 7122' },
  'APP/26/01658': { email: 'fatima.abdullahi@email.com', phone: '+234 802 210 3315', previousSchool: 'Government Girls College, Kaduna', qualification: 'WAEC · 8 credits', entryYear: '2026/2027', guardian: 'Musa Abdullahi', guardianPhone: '+234 803 415 8870' },
  'APP/26/01540': { email: 'david.ojo@email.com', phone: '+234 807 450 1260', previousSchool: 'St. Gregory College, Lagos', qualification: 'WAEC · 7 credits', entryYear: '2026/2027', guardian: 'Bisi Ojo', guardianPhone: '+234 812 113 8740' },
  'APP/26/01488': { email: 'blessing.ekanem@email.com', phone: '+234 805 730 4652', previousSchool: 'Community Secondary School, Uyo', qualification: 'WAEC · 8 credits', entryYear: '2026/2027', guardian: 'Grace Ekanem', guardianPhone: '+234 813 649 2085' },
}

function slug(id: string) { return id.replaceAll('/', '-') }
function Info({ label, children }: { label: string; children: ReactNode }) { return <div className="application-info"><dt>{label}</dt><dd>{children}</dd></div> }

export default function ApplicationDetailPage() {
  const { applicantId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as { applicant?: Applicant } | null
  const applicant = routeState?.applicant ?? applicants.find((record) => slug(record.id) === applicantId)
  if (!applicant) return <div className="page"><PageHeading eyebrow="ADMISSIONS" title="Application not found" description="This application is not available in the current sample dataset." actions={<button className="button secondary" onClick={() => navigate('/admissions')}><ArrowLeft size={15}/> Admissions</button>}/></div>

  const details = applicantDetails[applicant.id] ?? { email: `${applicant.name.toLowerCase().replaceAll(' ', '.')}@email.com`, phone: '+234 800 000 0000', previousSchool: 'Not provided', qualification: 'Awaiting verification', entryYear: '2026/2027', guardian: 'Not provided', guardianPhone: 'Not provided' }
  const initials = applicant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const documents = [
    { name: 'Academic result', description: 'WAEC / NECO certificate', ready: applicant.status !== 'Documents needed' },
    { name: 'Identity document', description: 'Birth certificate or national ID', ready: true },
    { name: 'Passport photograph', description: 'Recent colour photograph', ready: true },
    { name: 'Application payment', description: '₦25,000 application fee', ready: applicant.status !== 'Documents needed' },
  ]

  return <div className="page application-detail-page">
    <PageHeading eyebrow="APPLICATION REVIEW" title={applicant.name} description="Applicant profile, supporting documents and admission review progress." actions={<button className="button secondary" onClick={() => navigate('/admissions')}><ArrowLeft size={15}/> Applicant directory</button>} />
    <section className="application-profile-banner card"><div className="application-applicant-identity"><div className="application-avatar" aria-hidden="true">{initials}</div><div><span>APPLICATION ID</span><h2>{applicant.id}</h2><div className="application-meta"><span><BookOpen size={14}/>{applicant.programme}</span><span><CalendarDays size={14}/>Submitted {applicant.submitted}</span></div></div></div><span className={`badge ${applicant.status === 'Offer issued' ? 'success' : applicant.status === 'Under review' ? 'pending' : 'neutral'}`}>{applicant.status}</span></section>
    <section className="application-stats"><div className="card application-stat"><span>Application cycle</span><strong>{details.entryYear}</strong><small>Undergraduate admission</small></div><div className="card application-stat"><span>First choice</span><strong>{applicant.programme}</strong><small>Full-time programme</small></div><div className="card application-stat"><span>Documents verified</span><strong>{documents.filter((document) => document.ready).length} of {documents.length}</strong><small>Checklist completion</small></div></section>
    <div className="application-detail-layout"><div className="application-detail-main">
      <section className="card application-detail-card"><div className="application-section-heading"><span><UserRound size={17}/></span><div><h2>Applicant information</h2><p>Contact details and academic background</p></div></div><dl className="application-info-grid"><Info label="Full name">{applicant.name}</Info><Info label="Email"><a href={`mailto:${details.email}`}>{details.email}</a></Info><Info label="Phone"><a href={`tel:${details.phone.replaceAll(' ', '')}`}>{details.phone}</a></Info><Info label="Previous school">{details.previousSchool}</Info><Info label="Entry qualification">{details.qualification}</Info><Info label="Intended programme">{applicant.programme}</Info><Info label="Parent / guardian">{details.guardian}</Info><Info label="Guardian phone">{details.guardianPhone}</Info></dl></section>
      <section className="card application-detail-card"><div className="application-section-heading"><span className="violet"><FileCheck2 size={17}/></span><div><h2>Document checklist</h2><p>Items required to complete application screening</p></div></div><div className="application-documents">{documents.map((document) => <div className="application-document" key={document.name}><i className={document.ready ? 'ready' : 'missing'}>{document.ready ? <Check size={14}/> : <ClipboardCheck size={14}/>}</i><span><b>{document.name}</b><small>{document.description}</small></span><strong className={document.ready ? 'document-ready' : 'document-pending'}>{document.ready ? 'Verified' : 'Required'}</strong></div>)}</div></section>
    </div><aside className="application-detail-aside">
      <section className="card application-review-card"><div className="application-section-heading"><span className="green"><BadgeCheck size={17}/></span><div><h2>Review progress</h2><p>Admission decision workflow</p></div></div><div className="application-steps"><div className="complete"><i><Check size={12}/></i><span><b>Application received</b><small>{applicant.submitted}</small></span></div><div className="complete"><i><Check size={12}/></i><span><b>Initial screening</b><small>Identity and entry details checked</small></span></div><div className={applicant.status === 'Under review' ? 'current' : 'complete'}><i>{applicant.status === 'Under review' ? '3' : <Check size={12}/>}</i><span><b>Faculty review</b><small>{applicant.status === 'Under review' ? 'Decision pending' : 'Review completed'}</small></span></div><div className={applicant.status === 'Offer issued' ? 'complete' : ''}><i>{applicant.status === 'Offer issued' ? <Check size={12}/> : '4'}</i><span><b>Admission decision</b><small>{applicant.status === 'Offer issued' ? 'Offer issued' : 'Awaiting decision'}</small></span></div></div></section>
      <section className="card application-contact-card"><div className="application-section-heading"><span><Phone size={17}/></span><div><h2>Contact applicant</h2><p>Follow up on the submitted application</p></div></div><a className="application-contact-link" href={`mailto:${details.email}`}>{details.email}<ArrowRight size={14}/></a><a className="application-contact-link" href={`tel:${details.phone.replaceAll(' ', '')}`}>{details.phone}<ArrowRight size={14}/></a></section>
    </aside></div>
  </div>
}

export function ApplicantOwnApplicationPage() {
  const navigate = useNavigate()
  const applicant = getApplicantSession()
  if (!applicant) return <div className="page"><PageHeading eyebrow="APPLICANT PORTAL" title="Sign in to view your application" description="Your application details are available after you sign in to your applicant account." actions={<button className="button primary" onClick={() => navigate('/applicant/login')}>Applicant sign in</button>}/></div>
  const offered = applicant.status === 'Offer issued'
  const needsDocuments = applicant.status === 'Documents needed'
  const initials = applicant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  return <div className="page application-detail-page applicant-own-application"><PageHeading eyebrow="MY APPLICATION" title="Application status" description="Review your submitted details and follow the admissions process." actions={<button className="button secondary" onClick={() => navigate('/')}><ArrowLeft size={15}/> Applicant dashboard</button>}/>
    <section className="application-profile-banner card"><div className="application-applicant-identity"><div className="application-avatar" aria-hidden="true">{initials}</div><div><span>APPLICATION ID</span><h2>{applicant.applicationId}</h2><div className="application-meta"><span><BookOpen size={14}/>{applicant.programme}</span><span><CalendarDays size={14}/>Submitted {applicant.submitted}</span></div></div></div><span className={`badge ${offered ? 'success' : applicant.status === 'Under review' ? 'pending' : 'neutral'}`}>{applicant.status}</span></section>
    <section className="application-stats"><div className="card application-stat"><span>Applicant</span><strong>{applicant.name}</strong><small>{applicant.email}</small></div><div className="card application-stat"><span>Application cycle</span><strong>{applicant.cycleTitle}</strong><small>{applicant.cycleSlug.replaceAll('-', '/').slice(0, 9)}</small></div><div className="card application-stat"><span>Programme choice</span><strong>{applicant.programme}</strong><small>Undergraduate · Full-time</small></div></section>
    <div className="application-detail-layout"><section className="card application-detail-card"><div className="application-section-heading"><span className="green"><BadgeCheck size={17}/></span><div><h2>Application progress</h2><p>We will update your status here as your application is reviewed.</p></div></div><div className="application-steps"><div className="complete"><i><Check size={12}/></i><span><b>Application submitted</b><small>{applicant.submitted}</small></span></div><div className="complete"><i><Check size={12}/></i><span><b>Account created</b><small>Your applicant portal is ready</small></span></div><div className={applicant.status === 'Under review' ? 'current' : 'complete'}><i>{applicant.status === 'Under review' ? '3' : <Check size={12}/>}</i><span><b>Admissions review</b><small>{needsDocuments ? 'Additional documents requested' : offered ? 'Review completed' : 'Your application is under review'}</small></span></div><div className={offered ? 'complete' : ''}><i>{offered ? <Check size={12}/> : '4'}</i><span><b>Admission decision</b><small>{offered ? 'An offer is available' : 'We will notify you when a decision is ready'}</small></span></div></div></section><aside className="card application-contact-card"><div className="application-section-heading"><span><UserRound size={17}/></span><div><h2>Submitted details</h2><p>Your application contact information</p></div></div><dl className="application-info-grid"><Info label="Full name">{applicant.name}</Info><Info label="Email"><a href={`mailto:${applicant.email}`}>{applicant.email}</a></Info><Info label="Phone"><a href={`tel:${applicant.phone.replaceAll(' ', '')}`}>{applicant.phone}</a></Info><Info label="Programme">{applicant.programme}</Info></dl></aside></div>
  </div>
}
