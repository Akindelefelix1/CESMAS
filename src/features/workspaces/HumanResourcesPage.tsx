import { Building2, ExternalLink } from 'lucide-react'
import { PageHeading } from '@/shared/PageHeading'
import './human-resources-page.css'

const humanResourcesUrl = 'https://cephassuite.com/cephas-hr'

export default function HumanResourcesPage() {
  return <div className="page hr-overview-page">
    <PageHeading
      eyebrow="INSTITUTION · PEOPLE OPERATIONS"
      title="Human resources"
      description="Cephas HR is the connected workspace for your institution’s workforce operations."
      actions={<a className="button primary" href={humanResourcesUrl} target="_blank" rel="noopener noreferrer">Open Cephas HR <ExternalLink size={15}/></a>}
    />
    <section className="card hr-overview-card" aria-labelledby="hr-overview-title">
      <span className="hr-overview-icon"><Building2 size={22}/></span>
      <div>
        <h2 id="hr-overview-title">Workforce management in one place</h2>
        <p>Use Cephas HR to manage staff records, recruitment, leave, payroll, performance and workforce reports. These services are provided in the connected HR workspace.</p>
        <p><a href={humanResourcesUrl} target="_blank" rel="noopener noreferrer">Go to the Cephas HR workspace <ExternalLink size={13}/></a></p>
      </div>
    </section>
  </div>
}
