import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, BookOpen, CalendarDays, Check, ClipboardCheck, FileCheck2, Phone, UserRound } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeading } from '@/shared/PageHeading'
import { loadAdmissionApplication, type AdmissionApplication } from './admissions-api'
import './application-detail.css'

function Info({ label, children }: { label: string; children: ReactNode }) { return <div className="application-info"><dt>{label}</dt><dd>{children}</dd></div> }

export default function ApplicationDetailPage() {
  const { applicantId = '' } = useParams()
  const navigate = useNavigate()
  const [applicant, setApplicant] = useState<AdmissionApplication | null>(null)
  const [loadedApplicationId, setLoadedApplicationId] = useState('')
  const loading = loadedApplicationId !== applicantId
  const [error, setError] = useState('')
  useEffect(() => { let active = true; loadAdmissionApplication(applicantId).then((result) => { if (active) { setApplicant(result); setError('') } }).catch((cause: unknown) => { if (active) { setApplicant(null); setError(cause instanceof Error ? cause.message : 'Could not load this application.') } }).finally(() => { if (active) setLoadedApplicationId(applicantId) }); return () => { active = false } }, [applicantId])
  if (loading) return <div className="page"><PageHeading eyebrow="ADMISSIONS" title="Loading application" description="Retrieving the application from the institution records."/></div>
  if (!applicant) return <div className="page"><PageHeading eyebrow="ADMISSIONS" title="Application unavailable" description={error || 'This application could not be found.'} actions={<button className="button secondary" onClick={() => navigate('/admissions')}><ArrowLeft size={15}/> Admissions</button>}/></div>

  const details = { email: applicant.email, phone: applicant.phone, previousSchool: applicant.previousSchool, qualification: applicant.qualification, entryYear: applicant.academicSession }
  const initials = applicant.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const documents = [
    { name: 'Entry qualification', description: applicant.qualification, ready: false },
    { name: 'Identity document', description: 'No document has been uploaded', ready: false },
    { name: 'Application payment', description: applicant.feeStatus === 'Pending' ? `₦${(applicant.feeAmount ?? 0).toLocaleString('en-NG')} fee outstanding` : applicant.feeStatus === 'Paid' ? `₦${(applicant.feeAmount ?? 0).toLocaleString('en-NG')} fee paid` : applicant.feeStatus === 'Not required' ? 'No application fee required' : 'Fee status not recorded', ready: applicant.feeStatus !== 'Pending' },
  ]

  return <div className="page application-detail-page">
    <PageHeading eyebrow="APPLICATION REVIEW" title={applicant.name} description="Applicant profile, supporting documents and admission review progress." actions={<button className="button secondary" onClick={() => navigate('/admissions')}><ArrowLeft size={15}/> Applicant directory</button>} />
    <section className="application-profile-banner card"><div className="application-applicant-identity"><div className="application-avatar" aria-hidden="true">{initials}</div><div><span>APPLICATION ID</span><h2>{applicant.id}</h2><div className="application-meta"><span><BookOpen size={14}/>{applicant.programme}</span><span><CalendarDays size={14}/>Submitted {applicant.submitted}</span></div></div></div><span className={`badge ${applicant.status === 'Accepted' || applicant.status === 'Offer issued' ? 'success' : applicant.status === 'Under review' || applicant.status === 'Payment required' ? 'pending' : 'neutral'}`}>{applicant.status}</span></section>
    <section className="application-stats"><div className="card application-stat"><span>Application cycle</span><strong>{details.entryYear}</strong><small>{applicant.cycleTitle}</small></div><div className="card application-stat"><span>First choice</span><strong>{applicant.programme}</strong><small>{applicant.studyMode} study mode</small></div><div className="card application-stat"><span>Documents verified</span><strong>{documents.filter((document) => document.ready).length} of {documents.length}</strong><small>Checklist status</small></div></section>
    <div className="application-detail-layout"><div className="application-detail-main">
      <section className="card application-detail-card"><div className="application-section-heading"><span><UserRound size={17}/></span><div><h2>Applicant information</h2><p>Contact details and academic background</p></div></div><dl className="application-info-grid"><Info label="Full name">{applicant.name}</Info><Info label="Email"><a href={`mailto:${details.email}`}>{details.email}</a></Info><Info label="Phone"><a href={`tel:${details.phone.replaceAll(' ', '')}`}>{details.phone}</a></Info><Info label="Previous school">{details.previousSchool || 'Not provided'}</Info><Info label="Entry qualification">{details.qualification || 'Not provided'}</Info><Info label="Intended programme">{applicant.programme}</Info><Info label="Study mode">{applicant.studyMode ?? 'Not recorded'}</Info></dl></section>
      <section className="card application-detail-card"><div className="application-section-heading"><span className="violet"><FileCheck2 size={17}/></span><div><h2>Document checklist</h2><p>Items required to complete application screening</p></div></div><div className="application-documents">{documents.map((document) => <div className="application-document" key={document.name}><i className={document.ready ? 'ready' : 'missing'}>{document.ready ? <Check size={14}/> : <ClipboardCheck size={14}/>}</i><span><b>{document.name}</b><small>{document.description}</small></span><strong className={document.ready ? 'document-ready' : 'document-pending'}>{document.ready ? 'Verified' : 'Required'}</strong></div>)}</div></section>
    </div><aside className="application-detail-aside">
      <section className="card application-review-card"><div className="application-section-heading"><span className="green"><BadgeCheck size={17}/></span><div><h2>Review progress</h2><p>Admission decision workflow</p></div></div><div className="application-steps"><div className="complete"><i><Check size={12}/></i><span><b>Application received</b><small>{applicant.submitted}</small></span></div><div className={applicant.status === 'Under review' ? 'current' : applicant.status === 'Payment required' ? '' : 'complete'}><i>{applicant.status === 'Under review' ? '2' : applicant.status === 'Payment required' ? '2' : <Check size={12}/>}</i><span><b>Initial screening</b><small>{applicant.feeStatus === 'Pending' ? 'Waiting for application fee' : applicant.status === 'Under review' ? 'Screening in progress' : 'Screening recorded'}</small></span></div><div className={applicant.status === 'Under review' ? '' : applicant.status === 'Documents needed' ? 'current' : applicant.status === 'Offer issued' || applicant.status === 'Accepted' || applicant.status === 'Declined' ? 'complete' : ''}><i>{applicant.status === 'Offer issued' || applicant.status === 'Accepted' || applicant.status === 'Declined' ? <Check size={12}/> : '3'}</i><span><b>Faculty review</b><small>{applicant.status === 'Documents needed' ? 'Documents requested' : applicant.status === 'Under review' ? 'Awaiting decision' : 'Review updated'}</small></span></div><div className={applicant.status === 'Offer issued' || applicant.status === 'Accepted' ? 'complete' : ''}><i>{applicant.status === 'Offer issued' || applicant.status === 'Accepted' ? <Check size={12}/> : '4'}</i><span><b>Admission decision</b><small>{applicant.status === 'Accepted' ? 'Admission accepted' : applicant.status === 'Offer issued' ? 'Offer issued' : applicant.status === 'Declined' ? 'Decision complete' : 'Awaiting decision'}</small></span></div></div></section>
      <section className="card application-contact-card"><div className="application-section-heading"><span><Phone size={17}/></span><div><h2>Contact applicant</h2><p>Follow up on the submitted application</p></div></div><a className="application-contact-link" href={`mailto:${details.email}`}>{details.email}<ArrowRight size={14}/></a><a className="application-contact-link" href={`tel:${details.phone.replaceAll(' ', '')}`}>{details.phone}<ArrowRight size={14}/></a></section>
    </aside></div>
  </div>
}

export function ApplicantOwnApplicationPage() {
  const navigate = useNavigate()
  return <div className="page"><PageHeading eyebrow="APPLICANT PORTAL" title="Application status updates" description="Applicant self-service sign-in is not connected. Save your application reference and contact the institution admissions office for updates." actions={<button className="button secondary" onClick={() => navigate('/applicant/login')}><ArrowLeft size={15}/> Applicant information</button>}/></div>
}
