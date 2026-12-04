import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileCheck2, ShieldCheck } from 'lucide-react'
import type { Role } from '@/types'
import { getApplicantSession } from '@/features/admissions/applicant-auth'
import { PageHeading } from '@/shared/PageHeading'
import { getGradebookRecords, getResultApprovalPolicy, gradebookChangedEvent, resultApprovalPolicyChangedEvent } from './gradebook-store'
import CourseGradebook from './CourseGradebook'

export default function ResultsPage({ role, actorName }: { role: Role; actorName: string }) {
  const [policy, setPolicy] = useState(getResultApprovalPolicy)
  const [records, setRecords] = useState(getGradebookRecords)
  const applicant = getApplicantSession()
  const studentName = applicant?.name ?? actorName
  const released = records.filter((record) => record.approvalStatus === 'Approved'
    && (record.studentId === applicant?.applicationId || record.studentName?.trim().toLowerCase() === studentName.trim().toLowerCase()))
  const isStudent = role === 'Student'
  const hasStaffAccess = ['Institution Administrator', 'Lecturer', 'Class Tutor', 'HOD', 'Dean', 'Registrar', 'Course Adviser', 'QA Officer'].includes(role)

  useEffect(() => {
    const refresh = () => { setPolicy(getResultApprovalPolicy()); setRecords(getGradebookRecords()) }
    window.addEventListener(gradebookChangedEvent, refresh)
    window.addEventListener(resultApprovalPolicyChangedEvent, refresh)
    window.addEventListener('storage', refresh)
    return () => { window.removeEventListener(gradebookChangedEvent, refresh); window.removeEventListener(resultApprovalPolicyChangedEvent, refresh); window.removeEventListener('storage', refresh) }
  }, [])

  return <div className="page results-page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Results & transcripts" description={isStudent ? 'Your course results are shown after every administrator-configured approval stage is complete.' : 'Review result approval progress and release completed results to students.'} actions={!isStudent ? <Link className="button primary" to="/grading">Open gradebook <ArrowRight size={14}/></Link> : undefined}/>
    {isStudent ? <>{released.length === 0 && <section className="card results-release-notice"><ShieldCheck size={18}/><div><b>No results have been released to your account</b><p>Results remain hidden until each approval stage configured by the institution administrator is complete.</p></div></section>}<CourseGradebook role={role} actorName={actorName}/></> : hasStaffAccess ? <>
      <section className="card results-release-notice"><FileCheck2 size={18}/><div><b>{policy.length ? `Approval order: ${policy.join(' → ')}` : 'Result approval process is not configured'}</b><p>{policy.length ? 'Complete approval stages in order. Students gain access only after the final stage.' : 'An institution administrator must configure at least one approval stage in Grading system before results can be released.'}</p></div></section>
      <section className="card results-approval-summary"><div><span>Awaiting approval</span><b>{records.filter((record) => record.approvalStatus === 'Pending approval').length}</b></div><div><span>Released to students</span><b>{records.filter((record) => record.approvalStatus === 'Approved').length}</b></div><div><span>Draft / incomplete</span><b>{records.filter((record) => !record.approvalStatus || record.approvalStatus === 'Draft' || record.approvalStatus === 'Awaiting approval setup').length}</b></div></section>
      <CourseGradebook role={role} actorName={actorName}/>
    </> : <section className="card results-release-notice"><ShieldCheck size={18}/><div><b>Results are not linked to this account</b><p>Ask your institution to connect your account to a student record before viewing results.</p></div></section>}
  </div>
}
