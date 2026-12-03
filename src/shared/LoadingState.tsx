import { GraduationCap } from 'lucide-react'
import './loading-state.css'

export function LoadingState({ label = 'Loading your workspace' }: { label?: string }) {
  return <div className="page-loading" role="status" aria-live="polite">
    <div className="loading-state-card">
      <div className="loading-state-mark"><GraduationCap size={19}/><span/></div>
      <div className="loading-state-copy"><strong>{label}</strong><span>Getting things ready for you</span></div>
      <div className="loading-state-track" aria-hidden="true"><i/></div>
    </div>
    <span className="sr-only">{label}</span>
  </div>
}
