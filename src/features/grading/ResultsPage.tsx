import { Link } from 'react-router-dom'
import { ArrowRight, FileCheck2 } from 'lucide-react'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import CourseGradebook from './CourseGradebook'
import './grading.css'

export default function ResultsPage({ role, actorName }: { role: Role; actorName: string }) {
  const student = role === 'Student'
  const staff = ['Institution Administrator', 'Lecturer', 'Class Tutor', 'HOD', 'Dean', 'Registrar', 'Course Adviser', 'QA Officer'].includes(role)
  return <div className="page results-page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Results & transcripts" description={student ? 'View course results after the institution approval process is complete.' : 'Review course results and approval progress from the institution gradebook.'} actions={!student && staff ? <Link className="button primary" to="/grading">Open grading system <ArrowRight size={14}/></Link> : undefined}/>
    {!student && !staff ? <section className="card results-release-notice"><FileCheck2 size={18}/><div><b>Results are not linked to this role</b><p>Contact your institution administrator if you need access to course results.</p></div></section> : <CourseGradebook role={role} actorName={actorName}/>}
  </div>
}
