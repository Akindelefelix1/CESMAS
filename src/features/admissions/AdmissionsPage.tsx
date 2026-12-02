import { useMemo, useState } from 'react'
import { Activity, ArrowDownLeft, Check, ChevronLeft, ChevronRight, Copy, Download, Eye, ExternalLink, Plus, Search, Users, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { applicants as initialApplicants } from '@/mocks/data'
import type { Applicant } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { applicationProgrammes, getApplicantApplications, getApplicationCycles, saveApplicationCycle, type ApplicationCycle } from './applicant-auth'
import './application-links.css'

function AdmissionMetric({ title, value, detail, icon, tone }: { title: string; value: string; detail: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{detail}</span></div></div>
}

export default function AdmissionsPage() {
  const pageSize = 5
  const [records, setRecords] = useState<Applicant[]>(() => [...getApplicantApplications(), ...initialApplicants])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All applications')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [name, setName] = useState('')
  const [programme, setProgramme] = useState('Computer Science')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const [cycleDialogOpen, setCycleDialogOpen] = useState(false)
  const [cycles, setCycles] = useState<ApplicationCycle[]>(getApplicationCycles)
  const [cycleTitle, setCycleTitle] = useState('Undergraduate admissions')
  const [cycleSession, setCycleSession] = useState('2026/2027')
  const [cycleDeadline, setCycleDeadline] = useState('2026-12-31')
  const dialogRef = useDialogAccessibility(dialogOpen, () => setDialogOpen(false))
  const cycleDialogRef = useDialogAccessibility(cycleDialogOpen, () => setCycleDialogOpen(false))

  const filtered = useMemo(() => records.filter((applicant) =>
    `${applicant.name} ${applicant.id} ${applicant.programme}`.toLowerCase().includes(query.trim().toLowerCase())
    && (filter === 'All applications' || applicant.status === filter)), [records, query, filter])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)
  const reviewed = records.filter((applicant) => applicant.status === 'Under review').length
  const offered = records.filter((applicant) => applicant.status === 'Offer issued').length
  const needsDocuments = records.filter((applicant) => applicant.status === 'Documents needed').length

  const updateStatus = (id: string, status: Applicant['status']) => {
    setRecords((current) => current.map((applicant) => applicant.id === id ? { ...applicant, status } : applicant))
    toast.success('Application status updated in this demo')
  }

  const exportCsv = () => {
    const rows = [['Application ID', 'Applicant', 'Programme', 'Submitted', 'Status'], ...visible.map((applicant) => [applicant.id, applicant.name, applicant.programme, applicant.submitted, applicant.status])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'admissions.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Application list downloaded')
  }

  const addApplicant = () => {
    if (name.trim().length < 3) { toast.error('Enter a valid applicant name'); return }
    const record: Applicant = { id: `APP/27/${String(Date.now()).slice(-5)}`, name: name.trim(), programme, submitted: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()), status: 'Under review' }
    setRecords((current) => [record, ...current]); setName(''); setFilter('All applications'); setQuery(''); setPage(1); setDialogOpen(false)
    toast.success('Applicant added to the sample review queue')
  }

  const createCycle = () => {
    if (cycleTitle.trim().length < 4) { toast.error('Enter an application cycle name'); return }
    if (!cycleDeadline) { toast.error('Choose an application deadline'); return }
    const slugTitle = cycleTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const cycle: ApplicationCycle = { id: `CYC-${Date.now()}`, slug: `${cycleSession.replace('/', '-')}-${slugTitle}-${Date.now().toString(36)}`, title: cycleTitle.trim(), academicSession: cycleSession, closingDate: cycleDeadline, status: 'Open', programmes: applicationProgrammes }
    setCycles(saveApplicationCycle(cycle)); setCycleDialogOpen(false); setCycleTitle('Undergraduate admissions'); setCycleSession('2026/2027'); setCycleDeadline('2026-12-31')
    toast.success('Public application link created')
  }

  const copyApplicationLink = async (cycle: ApplicationCycle) => {
    const link = `${window.location.origin}/apply/${cycle.slug}`
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Application link copied', { description: link })
    } catch {
      const input = document.createElement('textarea'); input.value = link; input.style.position = 'fixed'; input.style.opacity = '0'; document.body.append(input); input.select(); document.execCommand('copy'); input.remove()
      toast.success('Application link copied', { description: link })
    }
  }

  return <div className="page">
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Admissions" description="Review applications and track applicant progress for the 2026/2027 cycle." actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button><button className="button secondary" onClick={() => setCycleDialogOpen(true)}><ExternalLink size={15}/> Create application link</button><button className="button primary" onClick={() => setDialogOpen(true)}><Plus size={16}/> Add applicant</button></>} />
    <section className="metric-grid"><AdmissionMetric title="Applications received" value={String(records.length)} detail="sample records" icon={<ArrowDownLeft size={17}/>} tone="blue"/><AdmissionMetric title="Under review" value={String(reviewed)} detail="awaiting decision" icon={<Activity size={17}/>} tone="amber"/><AdmissionMetric title="Offers issued" value={String(offered)} detail="sample applicants" icon={<Check size={17}/>} tone="green"/><AdmissionMetric title="Documents needed" value={String(needsDocuments)} detail="follow up required" icon={<Users size={17}/>} tone="purple"/></section>
    <section className="card application-links-panel"><div className="application-links-heading"><div><h2>Public application links</h2><p>Share an application form for applicants to create an account and apply.</p></div><button className="button primary" onClick={() => setCycleDialogOpen(true)}><Plus size={15}/> New link</button></div>{cycles.length ? <div className="application-cycle-list">{cycles.map((cycle) => <div className="application-cycle-row" key={cycle.id}><div className="application-cycle-main"><span className={`badge ${cycle.status === 'Open' ? 'success' : 'neutral'}`}>{cycle.status}</span><b>{cycle.title}</b><small>{cycle.academicSession} · Closes {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))} · {cycle.programmes.length} programmes</small><code>{window.location.origin}/apply/{cycle.slug}</code></div><div className="application-cycle-actions"><button className="button secondary small" onClick={() => copyApplicationLink(cycle)}><Copy size={13}/> Copy link</button><button className="button secondary small" onClick={() => navigate(`/apply/${cycle.slug}`)}>Open form <ExternalLink size={13}/></button></div></div>)}</div> : <div className="application-links-empty">No public application links yet. Create one to start receiving applications.</div>}</section>
    <section className="card directory" style={{ marginTop: 14 }}><div className="directory-head"><div><h2>Applicant directory</h2><p>Local sample records · update each applicant’s review status</p></div></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search applicants" placeholder="Search name, application ID or programme" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter applications by status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}><option>All applications</option><option>Under review</option><option>Offer issued</option><option>Documents needed</option><option>Declined</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>APPLICANT</th><th>PROGRAMME</th><th>APPLICATION ID</th><th>SUBMITTED</th><th>STATUS</th><th>UPDATE STATUS</th><th>ACTION</th></tr></thead><tbody>{visible.map((applicant) => <tr key={applicant.id}><td><b>{applicant.name}</b></td><td>{applicant.programme}</td><td>{applicant.id}</td><td>{applicant.submitted}</td><td><span className={`badge ${applicant.status === 'Offer issued' ? 'success' : applicant.status === 'Under review' ? 'pending' : 'neutral'}`}>{applicant.status}</span></td><td><select className="select-small" aria-label={`Update status for ${applicant.name}`} value={applicant.status} onChange={(event) => updateStatus(applicant.id, event.target.value as Applicant['status'])}><option>Under review</option><option>Offer issued</option><option>Documents needed</option><option>Declined</option></select></td><td><button className="icon-button" aria-label={`View ${applicant.name} application`} onClick={() => navigate(`/admissions/application/${applicant.id.replaceAll('/', '-')}`, { state: { applicant } })}><Eye size={15}/></button></td></tr>)}</tbody></table>{visible.length === 0 && <div className="empty">No applications match these filters.</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} applications</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {dialogOpen && <div className="modal-backdrop" onClick={() => setDialogOpen(false)}><section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="applicant-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="applicant-dialog-title">Add applicant</h2><p>This creates a local sample application.</p></div><button className="icon-button" onClick={() => setDialogOpen(false)} aria-label="Close dialog"><X size={18}/></button></div><label className="form-label">Applicant name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Adaobi Okeke"/></label><label className="form-label">Programme<select value={programme} onChange={(event) => setProgramme(event.target.value)}>{['Computer Science', 'Medicine & Surgery', 'Nursing Science', 'Law', 'Accounting', 'Economics'].map((item) => <option key={item}>{item}</option>)}</select></label><div className="modal-actions"><button className="button secondary" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button primary" onClick={addApplicant}>Add applicant</button></div></section></div>}
    {cycleDialogOpen && <div className="modal-backdrop" onClick={() => setCycleDialogOpen(false)}><section ref={cycleDialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="cycle-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="cycle-dialog-title">Create application link</h2><p>Set up a public form link for a new admissions cycle.</p></div><button className="icon-button" onClick={() => setCycleDialogOpen(false)} aria-label="Close cycle form"><X size={18}/></button></div><label className="form-label">Application cycle name<input autoFocus value={cycleTitle} onChange={(event) => setCycleTitle(event.target.value)} placeholder="e.g. Undergraduate admissions"/></label><label className="form-label">Academic session<select value={cycleSession} onChange={(event) => setCycleSession(event.target.value)}><option>2026/2027</option><option>2027/2028</option><option>2028/2029</option></select></label><label className="form-label">Application deadline<input type="date" value={cycleDeadline} onChange={(event) => setCycleDeadline(event.target.value)}/></label><p className="cycle-programme-note">The public form will include the available undergraduate programmes and create an applicant account for each submission.</p><div className="modal-actions"><button className="button secondary" onClick={() => setCycleDialogOpen(false)}>Cancel</button><button className="button primary" onClick={createCycle}>Create public link</button></div></section></div>}
  </div>
}
