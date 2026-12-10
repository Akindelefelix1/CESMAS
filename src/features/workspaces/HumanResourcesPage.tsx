import { useState } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import { PageHeading } from '@/shared/PageHeading'
import './human-resources-page.css'

const humanResourcesUrl = 'https://cephassuite.com/cephas-hr'

export default function HumanResourcesPage() {
  const [frameKey, setFrameKey] = useState(0)

  return <div className="page hr-integration-page">
    <PageHeading
      eyebrow="INSTITUTION · PEOPLE OPERATIONS"
      title="Human resources"
      description="Manage CESMAS workforce operations in the Cephas HR workspace."
      actions={<a className="button primary" href={humanResourcesUrl} target="_blank" rel="noopener noreferrer">Open Cephas HR <ExternalLink size={15}/></a>}
    />
    <section className="hr-integration-card" aria-label="Cephas HR workspace">
      <div className="hr-integration-toolbar">
        <div><b>Cephas HR</b><span>Full human resources workspace</span></div>
        <div className="hr-integration-actions">
          <button className="button secondary small" onClick={() => setFrameKey((key) => key + 1)}><RefreshCw size={14}/> Reload workspace</button>
          <a className="button secondary small" href={humanResourcesUrl} target="_blank" rel="noopener noreferrer">Open in new tab <ExternalLink size={14}/></a>
        </div>
      </div>
      <iframe
        key={frameKey}
        className="hr-integration-frame"
        src={humanResourcesUrl}
        title="Cephas HR human resources workspace"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <p className="hr-integration-help">If the workspace does not load here, open Cephas HR in a new tab. You may need to sign in to the HR system.</p>
    </section>
  </div>
}
