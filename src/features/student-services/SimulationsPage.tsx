import { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Clock3, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { PageHeading } from '@/shared/PageHeading'
import './student-services.css'

type Mode = 'Practice' | 'Assessment'
type Progress = 'Available' | 'In progress' | 'Completed'
type Simulation = { id: string; title: string; category: string; duration: string; progress: Progress }

const initialItems: Simulation[] = [
  { id: 'SIM-01', title: 'Patient triage fundamentals', category: 'Nursing', duration: '12 min', progress: 'Available' },
  { id: 'SIM-02', title: 'Business cash-flow planning', category: 'Business', duration: '18 min', progress: 'In progress' },
  { id: 'SIM-03', title: 'Network incident response', category: 'Computing', duration: '15 min', progress: 'Completed' },
]

export default function SimulationsPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('Practice')
  const [subject, setSubject] = useState('All subjects')
  const [items, setItems] = useState(initialItems)
  const visible = useMemo(() => items.filter((item) => subject === 'All subjects' || item.category === subject), [items, subject])

  const advance = (simulation: Simulation) => {
    if (simulation.progress === 'Completed') {
      toast.info(`Reviewing ${mode.toLowerCase()} feedback`, { description: `${simulation.title} · sample feedback` })
      return
    }
    const nextProgress: Progress = simulation.progress === 'Available' ? 'In progress' : 'Completed'
    setItems((current) => current.map((item) => item.id === simulation.id ? { ...item, progress: nextProgress } : item))
    toast.success(nextProgress === 'Completed' ? 'Simulation completed · sample feedback is ready' : `${mode} simulation started`)
  }

  return <div className="page"><PageHeading eyebrow="STUDENT SERVICES" title="Simulations" description="Practice realistic scenarios and build confidence before assessment." actions={<><div className="segmented">{(['Practice', 'Assessment'] as const).map((item) => <button className={mode === item ? 'selected' : ''} key={item} aria-pressed={mode === item} onClick={() => setMode(item)}>{item}</button>)}</div><button className="button secondary" onClick={() => navigate('/teaching')}>Teaching courses <ArrowRight size={14}/></button></>} />
    <div className="simulation-intro"><div><Sparkles size={18}/><span><b>{mode} mode</b><small>{mode === 'Practice' ? 'Explore at your own pace. Your progress stays in this browser.' : 'Complete a sample timed assessment and review feedback.'}</small></span></div><select className="select-small" aria-label="Filter simulations by subject" value={subject} onChange={(event) => setSubject(event.target.value)}><option>All subjects</option>{[...new Set(items.map((item) => item.category))].sort().map((category) => <option key={category}>{category}</option>)}</select></div>
    <div className="simulation-grid">{visible.map((item) => <article className="card simulation-card" key={item.id}><div className="simulation-icon"><BookOpen size={18}/></div><div className="simulation-meta"><span>{item.category}</span><span><Clock3 size={12}/>{item.duration}</span></div><h2>{item.title}</h2><p>{mode === 'Practice' ? 'Guided scenario with step-by-step feedback.' : 'Timed scenario with a sample completion score.'}</p>{item.progress === 'In progress' && <div className="simulation-progress" role="progressbar" aria-label={`${item.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={50}><i/></div>}<button className={`button ${item.progress === 'Completed' ? 'secondary' : 'primary'}`} onClick={() => advance(item)}>{item.progress === 'Completed' ? 'Review feedback' : item.progress === 'In progress' ? 'Complete simulation' : 'Start simulation'} <ArrowRight size={14}/></button></article>)}{visible.length === 0 && <div className="empty">No simulations are available for this subject.</div>}</div>
  </div>
}
