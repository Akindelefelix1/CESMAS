import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownLeft, Check, ChevronLeft, ChevronRight, Copy, CreditCard, Download, Eye, ExternalLink, Plus, Search, Users, X, Power, MoreHorizontal } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { applicants as initialApplicants } from '@/mocks/data'
import type { Applicant } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { applicantAccountsStorageKey, getAvailableApplicationProgrammes, getApplicantApplications, getApplicationCycles, getInstitutionToday, isApplicationCycleOpen, saveApplicationCycle, updateApplicantApplicationStatus, type ApplicationCycle, type StudyMode } from './applicant-auth'
import './application-links.css'

function AdmissionMetric({ title, value, detail, icon, tone }: { title: string; value: string; detail: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{detail}</span></div></div>
}

export default function AdmissionsPage() {
  const pageSize = 5
  const [records, setRecords] = useState<Applicant[]>(() => [...getApplicantApplications(), ...initialApplicants])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All applications')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const [cycleDialogOpen, setCycleDialogOpen] = useState(false)
  const [actionCycle, setActionCycle] = useState<ApplicationCycle | null>(null)
  const [cycles, setCycles] = useState<ApplicationCycle[]>(getApplicationCycles)
  const [cycleTitle, setCycleTitle] = useState('Undergraduate admissions')
  const [cycleSession, setCycleSession] = useState('2026/2027')
  const [cycleDeadline, setCycleDeadline] = useState('2026-12-31')
  const [feeType, setFeeType] = useState<'Free' | 'Paid'>('Free')
  const [feeAmount, setFeeAmount] = useState('25000')
  const [availableProgrammes, setAvailableProgrammes] = useState<string[]>(getAvailableApplicationProgrammes)
  const [selectedProgrammes, setSelectedProgrammes] = useState<string[]>(getAvailableApplicationProgrammes)
  const [availableStudyModes, setAvailableStudyModes] = useState<StudyMode[]>(['On-site', 'Virtual'])
  const cycleDialogRef = useDialogAccessibility(cycleDialogOpen, () => setCycleDialogOpen(false))
  const cycleActionDialogRef = useDialogAccessibility(actionCycle !== null, () => setActionCycle(null))

  useEffect(() => {
    const refreshApplications = (event: StorageEvent) => {
      if (event.key === applicantAccountsStorageKey) setRecords([...getApplicantApplications(), ...initialApplicants])
    }
    window.addEventListener('storage', refreshApplications)
    return () => window.removeEventListener('storage', refreshApplications)
  }, [])

  const filtered = useMemo(() => records.filter((applicant) =>
    `${applicant.name} ${applicant.id} ${applicant.programme}`.toLowerCase().includes(query.trim().toLowerCase())
    && (filter === 'All applications' || applicant.status === filter)), [records, query, filter])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)
  const reviewed = records.filter((applicant) => applicant.status === 'Under review').length
  const offered = records.filter((applicant) => applicant.status === 'Offer issued').length
  const needsDocuments = records.filter((applicant) => applicant.status === 'Documents needed').length
  const feesPending = records.filter((applicant) => applicant.feeStatus === 'Pending').length

  const openCycleDialog = () => {
    const programmes = getAvailableApplicationProgrammes()
    setAvailableProgrammes(programmes)
    setSelectedProgrammes(programmes)
    setAvailableStudyModes(['On-site', 'Virtual'])
    setCycleDialogOpen(true)
  }

  const toggleProgramme = (programme: string) => {
    setSelectedProgrammes((current) => current.includes(programme) ? current.filter((item) => item !== programme) : [...current, programme])
  }

  const toggleStudyMode = (mode: StudyMode) => {
    setAvailableStudyModes((current) => current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode])
  }

  const updateStatus = (id: string, status: Applicant['status']) => {
    if (records.find((applicant) => applicant.id === id)?.feeStatus === 'Pending') { toast.error('Application fee payment is required before review'); return }
    setRecords((current) => current.map((applicant) => applicant.id === id ? { ...applicant, status } : applicant))
    updateApplicantApplicationStatus(id, status)
    toast.success(status === 'Accepted' ? 'Applicant accepted' : 'Application status updated', {
      description: status === 'Accepted' ? 'The applicant will receive full student access when they sign in.' : undefined,
    })
  }

  const exportCsv = () => {
    const rows = [['Application ID', 'Applicant', 'Programme', 'Study mode', 'Submitted', 'Status'], ...visible.map((applicant) => [applicant.id, applicant.name, applicant.programme, applicant.studyMode ?? 'Not recorded', applicant.submitted, applicant.status])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'admissions.csv'; link.click(); URL.revokeObjectURL(url)
    toast.success('Application list downloaded')
  }

  const createCycle = () => {
    if (cycleTitle.trim().length < 4) { toast.error('Enter an application cycle name'); return }
    if (!cycleDeadline) { toast.error('Choose an application deadline'); return }
    if (cycleDeadline < getInstitutionToday()) { toast.error('Choose a deadline that has not passed'); return }
    if (selectedProgrammes.length === 0) { toast.error('Select at least one programme for applicants'); return }
    if (availableStudyModes.length === 0) { toast.error('Select at least one available study mode'); return }
    const amount = feeType === 'Paid' ? Number(feeAmount) : 0
    if (feeType === 'Paid' && (!Number.isFinite(amount) || amount <= 0)) { toast.error('Enter a valid application fee amount'); return }
    const slugTitle = cycleTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const currentProgrammes = getAvailableApplicationProgrammes()
    const programmes = selectedProgrammes.filter((programme) => currentProgrammes.includes(programme))
    if (programmes.length === 0) { toast.error('Select at least one programme that is still available'); return }
    const cycle: ApplicationCycle = { id: `CYC-${Date.now()}`, slug: `${cycleSession.replace('/', '-')}-${slugTitle}-${Date.now().toString(36)}`, title: cycleTitle.trim(), academicSession: cycleSession, closingDate: cycleDeadline, status: 'Open', programmes, studyModes: availableStudyModes, feeType, feeAmount: amount, currency: 'NGN' }
    setCycles(saveApplicationCycle(cycle)); setCycleDialogOpen(false); setCycleTitle('Undergraduate admissions'); setCycleSession('2026/2027'); setCycleDeadline('2026-12-31'); setFeeType('Free'); setFeeAmount('25000')
    toast.success('Public application link created')
  }

  const toggleCycle = (cycle: ApplicationCycle) => {
    if (cycle.status === 'Closed' && cycle.closingDate < getInstitutionToday()) { toast.error('This deadline has passed. Create a new application cycle with a future deadline.'); return }
    const updated = { ...cycle, status: cycle.status === 'Open' ? 'Closed' as const : 'Open' as const }
    setCycles(saveApplicationCycle(updated))
    toast.success(updated.status === 'Open' ? 'Application link activated' : 'Application link deactivated', {
      description: updated.status === 'Open' ? 'Applicants can now create accounts and submit applications.' : 'New applications are paused. Existing applicant accounts can still sign in.',
    })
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
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Admissions" description="Review applications submitted by applicants and manage admission decisions." actions={<><button className="button secondary" onClick={exportCsv}><Download size={15}/> Export</button><button className="button primary" onClick={openCycleDialog}><Plus size={16}/> Create admission link</button></>} />
    <section className="metric-grid admissions-metrics"><AdmissionMetric title="Applications received" value={String(records.length)} detail="applicant accounts" icon={<ArrowDownLeft size={17}/>} tone="blue"/><AdmissionMetric title="Under review" value={String(reviewed)} detail="awaiting decision" icon={<Activity size={17}/>} tone="amber"/><AdmissionMetric title="Offers issued" value={String(offered)} detail="admission offers" icon={<Check size={17}/>} tone="green"/><AdmissionMetric title="Documents needed" value={String(needsDocuments)} detail="follow up required" icon={<Users size={17}/>} tone="purple"/><AdmissionMetric title="Fees pending" value={String(feesPending)} detail="payment before review" icon={<CreditCard size={17}/>} tone="amber"/></section>
    <section className="card application-links-panel"><div className="application-links-heading"><div><h2>Admission applications</h2><p>Create a free or paid application, then share its public link.</p></div><button className="button primary" onClick={openCycleDialog}><Plus size={15}/> New application</button></div>{cycles.length ? <div className="application-cycle-list">{cycles.map((cycle) => <div className="application-cycle-row" key={cycle.id}><div className="application-cycle-main"><span className={`badge ${isApplicationCycleOpen(cycle) ? 'success' : 'neutral'}`}>{isApplicationCycleOpen(cycle) ? 'Active' : cycle.status === 'Closed' ? 'Inactive' : 'Expired'}</span><b>{cycle.title}</b><small>{cycle.academicSession} · Closes {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))} · {cycle.programmes.length} programmes | Modes: {cycle.studyModes.join(' & ')} · {cycle.feeType === 'Paid' ? `Fee ₦${cycle.feeAmount.toLocaleString('en-NG')}` : 'Free application'}</small><code>{window.location.origin}/apply/{cycle.slug}</code></div><div className="application-cycle-actions"><button className="button secondary small" onClick={() => setActionCycle(cycle)} aria-haspopup="dialog" aria-label={`Actions for ${cycle.title}`}><MoreHorizontal size={15}/> Actions</button></div></div>)}</div> : <div className="application-links-empty">No application links yet. Create one to start receiving applications.</div>}</section>
    <section className="card directory" style={{ marginTop: 14 }}><div className="directory-head"><div><h2>Applicant directory</h2><p>Applications arrive through public admission links. Accepting an applicant enables student access.</p></div></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search applicants" placeholder="Search name, application ID or programme" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter applications by status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}><option>All applications</option><option>Payment required</option><option>Under review</option><option>Offer issued</option><option>Accepted</option><option>Documents needed</option><option>Declined</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>APPLICANT</th><th>PROGRAMME</th><th>STUDY MODE</th><th>APPLICATION ID</th><th>SUBMITTED</th><th>APPLICATION FEE</th><th>STATUS</th><th>ADMISSION DECISION</th><th>ACTION</th></tr></thead><tbody>{visible.map((applicant) => <tr key={applicant.id}><td><b>{applicant.name}</b></td><td>{applicant.programme}</td><td>{applicant.studyMode ?? 'Not recorded'}</td><td>{applicant.id}</td><td>{applicant.submitted}</td><td>{applicant.feeStatus === 'Paid' ? <span className="badge success">Paid · ₦{(applicant.feeAmount ?? 0).toLocaleString('en-NG')}</span> : applicant.feeStatus === 'Pending' ? <span className="badge pending">Payment due · ₦{(applicant.feeAmount ?? 0).toLocaleString('en-NG')}</span> : applicant.feeStatus === 'Not required' ? <span className="badge neutral">Free</span> : <span className="muted">—</span>}</td><td><span className={`badge ${applicant.status === 'Accepted' || applicant.status === 'Offer issued' ? 'success' : applicant.status === 'Under review' || applicant.status === 'Payment required' ? 'pending' : 'neutral'}`}>{applicant.status}</span></td><td><select className="select-small" aria-label={`Update status for ${applicant.name}`} value={applicant.status} disabled={applicant.feeStatus === 'Pending'} onChange={(event) => updateStatus(applicant.id, event.target.value as Applicant['status'])}>{applicant.status === 'Payment required' && <option>Payment required</option>}<option>Under review</option><option>Offer issued</option><option>Accepted</option><option>Documents needed</option><option>Declined</option></select></td><td><button className="icon-button" aria-label={`View ${applicant.name} application`} onClick={() => navigate(`/admissions/application/${applicant.id.replaceAll('/', '-')}`, { state: { applicant } })}><Eye size={15}/></button></td></tr>)}</tbody></table>{visible.length === 0 && <div className="empty">No applications match these filters.</div>}</div>
      <div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} applications</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
    {actionCycle && <div className="modal-backdrop cycle-action-backdrop" onClick={() => setActionCycle(null)}><section ref={cycleActionDialogRef} className="modal cycle-action-dialog" role="dialog" aria-modal="true" aria-labelledby="cycle-action-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><span className={`badge ${isApplicationCycleOpen(actionCycle) ? 'success' : 'neutral'}`}>{isApplicationCycleOpen(actionCycle) ? 'Active' : actionCycle.status === 'Closed' ? 'Inactive' : 'Expired'}</span><h2 id="cycle-action-title">{actionCycle.title}</h2><p>{actionCycle.academicSession} · Closes {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${actionCycle.closingDate}T12:00:00`))}</p></div><button className="icon-button" aria-label="Close admission link actions" onClick={() => setActionCycle(null)}><X size={18}/></button></div><div className="cycle-action-details"><div><span>Programmes</span><b>{actionCycle.programmes.join(', ')}</b></div><div><span>Study modes</span><b>{actionCycle.studyModes.join(' & ')}</b></div><div><span>Application fee</span><b>{actionCycle.feeType === 'Paid' ? `₦${actionCycle.feeAmount.toLocaleString('en-NG')}` : 'Free application'}</b></div><div><span>Public link</span><code>{window.location.origin}/apply/{actionCycle.slug}</code></div></div><div className="cycle-action-buttons"><button className="button secondary" onClick={() => copyApplicationLink(actionCycle)}><Copy size={15}/> Copy link</button><button className="button secondary" onClick={() => { const slug = actionCycle.slug; setActionCycle(null); navigate(`/apply/${slug}`) }}>Preview <ExternalLink size={14}/></button><button className={`button ${actionCycle.status === 'Open' ? 'cycle-deactivate-button' : 'cycle-activate-button'}`} onClick={() => { toggleCycle(actionCycle); setActionCycle(null) }}><Power size={14}/>{actionCycle.status === 'Open' ? 'Deactivate link' : 'Activate link'}</button></div></section></div>}
    {cycleDialogOpen && <div className="modal-backdrop" onClick={() => setCycleDialogOpen(false)}><section ref={cycleDialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="cycle-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="cycle-dialog-title">Create application</h2><p>Set up the application, fee and public link.</p></div><button className="icon-button" onClick={() => setCycleDialogOpen(false)} aria-label="Close cycle form"><X size={18}/></button></div><label className="form-label">Application name<input autoFocus value={cycleTitle} onChange={(event) => setCycleTitle(event.target.value)} placeholder="e.g. Undergraduate admissions"/></label><label className="form-label">Academic session<select value={cycleSession} onChange={(event) => setCycleSession(event.target.value)}><option>2026/2027</option><option>2027/2028</option><option>2028/2029</option></select></label><label className="form-label">Application deadline<input type="date" min={getInstitutionToday()} value={cycleDeadline} onChange={(event) => setCycleDeadline(event.target.value)}/></label><label className="form-label">Application fee<select value={feeType} onChange={(event) => setFeeType(event.target.value as 'Free' | 'Paid')}><option value="Free">Free application</option><option value="Paid">Paid application</option></select></label>{feeType === 'Paid' && <label className="form-label">Application form fee (₦)<input type="number" min="1" step="1" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} placeholder="e.g. 25000"/></label>}<div className="form-label cycle-study-mode-field"><span id="cycle-study-mode-label">Study modes available to applicants</span><div role="group" aria-labelledby="cycle-study-mode-label" className="cycle-study-mode-options">{(['On-site', 'Virtual'] as const).map((mode) => <label className="cycle-study-mode-option" key={mode}><input type="checkbox" checked={availableStudyModes.includes(mode)} onChange={() => toggleStudyMode(mode)}/><span>{mode}</span></label>)}</div><small>Applicants must choose one of the enabled modes.</small></div><div className="form-label cycle-programme-field"><div className="cycle-programme-heading"><span id="cycle-programme-label">Programmes applicants can choose</span><button type="button" className="text-link" onClick={() => setSelectedProgrammes(selectedProgrammes.length === availableProgrammes.length ? [] : availableProgrammes)}>{selectedProgrammes.length === availableProgrammes.length ? 'Clear selection' : 'Select all'}</button></div><div className="cycle-programme-list" role="group" aria-labelledby="cycle-programme-label">{availableProgrammes.map((programme) => <label className="cycle-programme-option" key={programme}><input type="checkbox" checked={selectedProgrammes.includes(programme)} onChange={() => toggleProgramme(programme)}/><span>{programme}</span></label>)}</div><small>{selectedProgrammes.length} of {availableProgrammes.length} programmes selected</small></div><p className="cycle-programme-note">Applicants will create an account and submit their application. Paid applications must complete the application fee before admissions review can begin. Payments in this preview are simulated.</p><div className="modal-actions"><button className="button secondary" onClick={() => setCycleDialogOpen(false)}>Cancel</button><button className="button primary" onClick={createCycle}>Create application</button></div></section></div>}
  </div>
}
