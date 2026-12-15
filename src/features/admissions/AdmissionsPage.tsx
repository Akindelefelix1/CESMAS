import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, ArrowDownLeft, Check, ChevronLeft, ChevronRight, Copy, CreditCard, Download, Eye, ExternalLink, Plus, Search, Users, X, Power, MoreHorizontal } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import type { Applicant } from '@/mocks/data'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { getInstitutionToday, type AdmissionProgrammeOption, type ApplicantField, type ApplicationCycle, type ProgrammeType, type StudyMode } from './applicant-auth'
import { createAdmissionCycle, loadAdmissionApplications, loadAdmissionDashboard, updateAdmissionApplication, updateAdmissionCycle, type AdmissionApplication } from './admissions-api'
import './application-links.css'

function AdmissionMetric({ title, value, detail, icon, tone }: { title: string; value: string; detail: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{title}</span><i className={`metric-icon ${tone}`}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-foot"><span>{detail}</span></div></div>
}

export default function AdmissionsPage() {
  const pageSize = 10
  const cyclePageSize = 10
  const [records, setRecords] = useState<AdmissionApplication[]>([])
  const [applicationsTotal, setApplicationsTotal] = useState(0)
  const [pageCount, setPageCount] = useState(0)
  const [cycles, setCycles] = useState<ApplicationCycle[]>([])
  const [cyclePage, setCyclePage] = useState(1)
  const [cycleTotal, setCycleTotal] = useState(0)
  const [cycleTotalPages, setCycleTotalPages] = useState(0)
  const [summary, setSummary] = useState({ total: 0, underReview: 0, offers: 0, documents: 0, feesPending: 0 })
  const [availableProgrammes, setAvailableProgrammes] = useState<string[]>([])
  const [programmeOptions, setProgrammeOptions] = useState<AdmissionProgrammeOption[]>([])
  const requestVersion = useRef(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All applications')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [cycleDialogOpen, setCycleDialogOpen] = useState(false)
  const [actionCycle, setActionCycle] = useState<ApplicationCycle | null>(null)
  const [cycleTitle, setCycleTitle] = useState('')
  const [cycleSession, setCycleSession] = useState('')
  const [cycleDeadline, setCycleDeadline] = useState('')
  const [feeType, setFeeType] = useState<'Free' | 'Paid'>('Free')
  const [feeAmount, setFeeAmount] = useState('25000')
  const [selectedProgrammes, setSelectedProgrammes] = useState<string[]>([])
  const [cycleProgrammeType, setCycleProgrammeType] = useState<ProgrammeType>('Academic')
  const [availableStudyModes, setAvailableStudyModes] = useState<StudyMode[]>(['On-site'])
  const [requiredFields, setRequiredFields] = useState<ApplicantField[]>([])
  const navigate = useNavigate()
  const [academicSessions] = useState(() => {
    const currentAcademicYear = Number(new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', year: 'numeric' }).format(new Date()))
    return Array.from({ length: 6 }, (_, index) => `${currentAcademicYear + index}/${currentAcademicYear + index + 1}`)
  })
  const cycleDialogRef = useDialogAccessibility(cycleDialogOpen, () => setCycleDialogOpen(false))
  const cycleActionDialogRef = useDialogAccessibility(actionCycle !== null, () => setActionCycle(null))

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current
    setLoadError('')
    try {
      const [data, applicationPage] = await Promise.all([
        loadAdmissionDashboard({ cyclePage, pageSize: cyclePageSize }),
        loadAdmissionApplications({ page, pageSize, search: query, status: filter }),
      ])
      if (version !== requestVersion.current) return
      setRecords(applicationPage.applications)
      setApplicationsTotal(applicationPage.total)
      setPageCount(applicationPage.totalPages)
      setCycles(data.cycles)
      setCycleTotal(data.cycleTotal)
      setCycleTotalPages(data.cycleTotalPages)
      setSummary(data.summary)
      setAvailableProgrammes(data.programmes)
      setProgrammeOptions(data.programmeOptions ?? data.programmes.map((name) => ({ name, type: 'Academic' as const })))
      setSelectedProgrammes((current) => current.filter((programme) => data.programmes.includes(programme)))
    } catch (error) {
      if (version === requestVersion.current) setLoadError(error instanceof Error ? error.message : 'Could not load admissions data.')
    } finally {
      if (version === requestVersion.current) setLoading(false)
    }
  }, [page, pageSize, query, filter, cyclePage, cyclePageSize])

  useEffect(() => { void refresh(); return () => { requestVersion.current += 1 } }, [refresh])

  const visible = records
  const reviewed = summary.underReview
  const offered = summary.offers
  const needsDocuments = summary.documents
  const feesPending = summary.feesPending

  const openCycleDialog = () => {
    setCycleProgrammeType('Academic')
    setSelectedProgrammes(programmeOptions.filter((item) => item.type === 'Academic').map((item) => item.name))
    setRequiredFields([])
    setCycleSession(academicSessions[0] ?? '')
    setCycleDeadline('')
    setCycleDialogOpen(true)
  }
  const cycleProgrammeOptions = programmeOptions.filter((item) => item.type === cycleProgrammeType)
  const changeCycleProgrammeType = (type: ProgrammeType) => {
    setCycleProgrammeType(type)
    setSelectedProgrammes(programmeOptions.filter((item) => item.type === type).map((item) => item.name))
  }
  const toggleProgramme = (programme: string) => setSelectedProgrammes((current) => current.includes(programme) ? current.filter((item) => item !== programme) : [...current, programme])
  const toggleStudyMode = (mode: StudyMode) => setAvailableStudyModes((current) => current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode])
  const toggleRequiredField = (field: ApplicantField) => setRequiredFields((current) => current.includes(field) ? current.filter((item) => item !== field) : [...current, field])

  const updateStatus = async (id: string, status: Applicant['status']) => {
    const applicant = records.find((item) => item.id === id)
    if (applicant?.feeStatus === 'Pending' && status !== 'Payment required') { toast.error('Application fee payment is required before review'); return }
    setSaving(true)
    try {
      const saved = await updateAdmissionApplication(id, status)
      setRecords((current) => current.map((item) => item.id === id ? saved : item))
      window.dispatchEvent(new Event('cesmas-admissions-changed'))
      void refresh()
      toast.success(status === 'Accepted' ? 'Applicant accepted' : 'Application status updated')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update the application.') }
    finally { setSaving(false) }
  }

  const exportCsv = async () => {
    const all: AdmissionApplication[] = []
    const first = await loadAdmissionApplications({ page: 1, pageSize: 100, search: query, status: filter })
    all.push(...first.applications)
    for (let exportPage = 2; exportPage <= first.totalPages; exportPage += 1) all.push(...(await loadAdmissionApplications({ page: exportPage, pageSize: 100, search: query, status: filter })).applications)
    const rows = [['Application ID', 'Applicant', 'Email', 'Programme', 'Study mode', 'Submitted', 'Status'], ...all.map((applicant) => [applicant.id, applicant.name, applicant.email, applicant.programme, applicant.studyMode ?? 'Not recorded', applicant.submitted, applicant.status])]
    const csv = rows.map((row) => row.map((cell) => { const safe = /^[\t\r ]*[=+@-]/.test(cell) ? `'${cell}` : cell; return `"${safe.replaceAll('"', '""')}"` }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'admissions.csv'; link.click(); URL.revokeObjectURL(url)
  }

  const createCycle = async () => {
    if (cycleTitle.trim().length < 4) { toast.error('Enter an application cycle name'); return }
    if (!cycleDeadline || cycleDeadline < getInstitutionToday()) { toast.error('Choose a deadline that has not passed'); return }
    if (!/^\d{4}\/\d{4}$/.test(cycleSession)) { toast.error('Enter an academic session such as 2026/2027'); return }
    if (!selectedProgrammes.length) { toast.error('Select at least one programme for applicants'); return }
    if (!availableStudyModes.length) { toast.error('Select at least one available study mode'); return }
    const amount = feeType === 'Paid' ? Number(feeAmount) : 0
    if (feeType === 'Paid' && (!Number.isSafeInteger(amount) || amount <= 0)) { toast.error('Enter a valid application fee amount'); return }
    setSaving(true)
    try {
      const created = await createAdmissionCycle({ title: cycleTitle.trim(), academicSession: cycleSession, closingDate: cycleDeadline, programmeType: cycleProgrammeType, programmes: selectedProgrammes, studyModes: availableStudyModes, requiredFields, feeType, feeAmount: amount, currency: 'NGN' })
      setCycles((current) => [created, ...current]); setCycleDialogOpen(false); setCycleTitle(''); setFeeType('Free'); setFeeAmount('25000')
      toast.success('Public application link created')
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create the application link.') }
    finally { setSaving(false) }
  }

  const toggleCycle = async (cycle: ApplicationCycle): Promise<boolean> => {
    if (cycle.status === 'Closed' && cycle.closingDate < getInstitutionToday()) { toast.error('This deadline has passed. Create a new application cycle with a future deadline.'); return false }
    setSaving(true)
    try {
      const updated = await updateAdmissionCycle(cycle.id, cycle.status === 'Open' ? 'Closed' : 'Open')
      setCycles((current) => current.map((item) => item.id === updated.id ? updated : item))
      toast.success(updated.status === 'Open' ? 'Application link activated' : 'Application link deactivated')
      return true
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not update the application link.'); return false }
    finally { setSaving(false) }
  }

  const copyApplicationLink = async (cycle: ApplicationCycle) => {
    const link = `${window.location.origin}/apply/${cycle.slug}`
    try { await navigator.clipboard.writeText(link) } catch { const input = document.createElement('textarea'); input.value = link; input.style.position = 'fixed'; input.style.opacity = '0'; document.body.append(input); input.select(); document.execCommand('copy'); input.remove() }
    toast.success('Application link copied', { description: link })
  }

  return <div className="page" aria-busy={loading}>
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Admissions" description="Review applications submitted by applicants and manage admission decisions." actions={<><button className="button secondary" onClick={() => void exportCsv()} disabled={loading || Boolean(loadError)}><Download size={15}/> Export</button><div className="admissions-create-action"><button className="button primary" onClick={openCycleDialog} disabled={loading || Boolean(loadError) || !availableProgrammes.length} aria-describedby={!loading && !loadError && !availableProgrammes.length ? 'admissions-programme-requirement' : undefined}><Plus size={16}/> New application</button>{!loading && !loadError && !availableProgrammes.length && <small id="admissions-programme-requirement" role="status">Add a programme in <button className="text-link" onClick={() => navigate('/academics')}>Academic structure</button> to enable this.</small>}</div></>} />
    {loadError && <div className="empty" role="alert">{loadError}<button className="button secondary small" onClick={() => { setLoading(true); setLoadError(''); void refresh() }}>Retry</button></div>}
    <section className="metric-grid admissions-metrics"><AdmissionMetric title="Applications received" value={String(summary.total)} detail="submitted applications" icon={<ArrowDownLeft size={17}/>} tone="blue"/><AdmissionMetric title="Under review" value={String(reviewed)} detail="awaiting decision" icon={<Activity size={17}/>} tone="amber"/><AdmissionMetric title="Offers issued" value={String(offered)} detail="admission offers" icon={<Check size={17}/>} tone="green"/><AdmissionMetric title="Documents needed" value={String(needsDocuments)} detail="follow up required" icon={<Users size={17}/>} tone="purple"/><AdmissionMetric title="Fees pending" value={String(feesPending)} detail="payment before review" icon={<CreditCard size={17}/>} tone="amber"/></section>
    <section className="card application-links-panel"><div className="application-links-heading"><div><h2>Admission applications</h2><p>Create a free or paid application, then share its public link.</p></div></div>{loading ? <div className="application-links-empty" role="status">Loading application links…</div> : cycles.length ? <div className="application-cycle-list">{cycles.map((cycle) => { const active = cycle.status === 'Open' && cycle.closingDate >= getInstitutionToday(); return <div className="application-cycle-row" key={cycle.id}><div className="application-cycle-main"><span className={`badge ${active ? 'success' : 'neutral'}`}>{active ? 'Active' : cycle.status === 'Closed' ? 'Inactive' : 'Expired'}</span><b>{cycle.title}</b><small>{cycle.programmeType} programme · {cycle.academicSession} · Closes {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${cycle.closingDate}T12:00:00`))} · {cycle.programmes.length} programmes | Modes: {cycle.studyModes.join(' & ')} · {cycle.feeType === 'Paid' ? `Fee ${cycle.currency} ${cycle.feeAmount.toLocaleString('en-NG')}` : 'Free application'}</small><code>{window.location.origin}/apply/{cycle.slug}</code></div><div className="application-cycle-actions"><button className="button secondary small" onClick={() => setActionCycle(cycle)} aria-haspopup="dialog" aria-label={`Actions for ${cycle.title}`}><MoreHorizontal size={15}/> Actions</button></div></div> })}</div> : <div className="application-links-empty">No application links yet. Create one to start receiving applications.</div>}<div className="pagination"><span>Showing {cycles.length ? (cyclePage - 1) * cyclePageSize + 1 : 0} - {Math.min(cyclePage * cyclePageSize, cycleTotal)} of {cycleTotal} application links</span><div><button className="button secondary small" disabled={cyclePage <= 1 || loading} onClick={() => setCyclePage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={cyclePage >= cycleTotalPages || loading} onClick={() => setCyclePage((current) => Math.min(cycleTotalPages, current + 1))}>Next <ChevronRight size={15}/></button></div></div></section>
    <section className="card directory" style={{ marginTop: 14 }}><div className="directory-head"><div><h2>Applicant directory</h2><p>Applications arrive through public admission links. Application decisions are saved to the institution record.</p></div></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search applicants" placeholder="Search name, application ID or programme" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter applications by status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}><option>All applications</option><option>Payment required</option><option>Under review</option><option>Offer issued</option><option>Accepted</option><option>Documents needed</option><option>Declined</option></select></div>
      {loading ? <div className="empty" role="status">Loading applicant applications…</div> : <><div className="table-scroll"><table><thead><tr><th>APPLICANT</th><th>PROGRAMME</th><th>STUDY MODE</th><th>APPLICATION ID</th><th>SUBMITTED</th><th>APPLICATION FEE</th><th>STATUS</th><th>ADMISSION DECISION</th><th>ACTION</th></tr></thead><tbody>{visible.map((applicant) => <tr key={applicant.id}><td><b>{applicant.name}</b><small>{applicant.email}</small></td><td>{applicant.programme}</td><td>{applicant.studyMode ?? 'Not recorded'}</td><td>{applicant.id}</td><td>{applicant.submitted}</td><td>{applicant.feeStatus === 'Paid' ? <span className="badge success">Paid - {applicant.currency} {applicant.feeAmount.toLocaleString('en-NG')}</span> : applicant.feeStatus === 'Pending' ? <span className="badge pending">Payment due - {applicant.currency} {applicant.feeAmount.toLocaleString('en-NG')}</span> : <span className="badge neutral">Free</span>}</td><td><span className={`badge ${applicant.status === 'Accepted' || applicant.status === 'Offer issued' ? 'success' : applicant.status === 'Under review' || applicant.status === 'Payment required' ? 'pending' : 'neutral'}`}>{applicant.status}</span></td><td><select className="select-small" aria-label={`Update status for ${applicant.name}`} value={applicant.status} disabled={saving || applicant.feeStatus === 'Pending'} onChange={(event) => void updateStatus(applicant.id, event.target.value as Applicant['status'])}>{applicant.status === 'Payment required' && <option>Payment required</option>}<option>Under review</option><option>Offer issued</option><option>Accepted</option><option>Documents needed</option><option>Declined</option></select></td><td><button className="icon-button" aria-label={`View ${applicant.name} application`} onClick={() => navigate(`/admissions/application/${encodeURIComponent(applicant.id)}`, { state: { applicant } })}><Eye size={15}/></button></td></tr>)}</tbody></table>{visible.length === 0 && <div className="empty">No applications match these filters.</div>}</div><div className="pagination"><span>Showing {visible.length ? (page - 1) * pageSize + 1 : 0} - {Math.min(page * pageSize, applicationsTotal)} of {applicationsTotal} applications</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div></>}
    </section>
    {actionCycle && <div className="modal-backdrop cycle-action-backdrop" onClick={() => !saving && setActionCycle(null)}><section ref={cycleActionDialogRef} className="modal cycle-action-dialog" role="dialog" aria-modal="true" aria-labelledby="cycle-action-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><span className={`badge ${actionCycle.status === 'Open' && actionCycle.closingDate >= getInstitutionToday() ? 'success' : 'neutral'}`}>{actionCycle.status === 'Open' && actionCycle.closingDate >= getInstitutionToday() ? 'Active' : 'Inactive'}</span><h2 id="cycle-action-title">{actionCycle.title}</h2><p>{actionCycle.academicSession} · Closes {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${actionCycle.closingDate}T12:00:00`))}</p></div><button className="icon-button" aria-label="Close admission link actions" onClick={() => setActionCycle(null)} disabled={saving}><X size={18}/></button></div><div className="cycle-action-details"><div><span>Programme type</span><b>{actionCycle.programmeType}</b></div><div><span>Programmes</span><b>{actionCycle.programmes.join(', ')}</b></div><div><span>Study modes</span><b>{actionCycle.studyModes.join(' & ')}</b></div><div><span>Application fee</span><b>{actionCycle.feeType === 'Paid' ? `${actionCycle.currency} ${actionCycle.feeAmount.toLocaleString('en-NG')}` : 'Free application'}</b></div><div><span>Required applicant fields</span><b>{actionCycle.requiredFields.length ? actionCycle.requiredFields.map((field) => field === 'previousSchool' ? 'Previous school' : field === 'qualification' ? 'Entry qualification' : 'Supporting document upload').join(', ') : 'None beyond the standard required details'}</b></div><div><span>Public link</span><code>{window.location.origin}/apply/{actionCycle.slug}</code></div></div><div className="cycle-action-buttons"><button className="button secondary" onClick={() => void copyApplicationLink(actionCycle)}><Copy size={15}/> Copy link</button><button className="button secondary" onClick={() => { const slug = actionCycle.slug; setActionCycle(null); navigate(`/apply/${slug}`) }}>Preview <ExternalLink size={14}/></button><button className={`button ${actionCycle.status === 'Open' ? 'cycle-deactivate-button' : 'cycle-activate-button'}`} disabled={saving} onClick={async () => { if (await toggleCycle(actionCycle)) setActionCycle(null) }}><Power size={14}/>{actionCycle.status === 'Open' ? 'Deactivate link' : 'Activate link'}</button></div></section></div>}
    {cycleDialogOpen && <div className="modal-backdrop" onClick={() => !saving && setCycleDialogOpen(false)}><section ref={cycleDialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="cycle-dialog-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="cycle-dialog-title">Create application</h2><p>Set up the application, fee and public link.</p></div><button className="icon-button" onClick={() => setCycleDialogOpen(false)} aria-label="Close cycle form" disabled={saving}><X size={18}/></button></div><label className="form-label">Application name<input autoFocus value={cycleTitle} onChange={(event) => setCycleTitle(event.target.value)} placeholder="e.g. Undergraduate admissions"/></label><label className="form-label">Application type<select value={cycleProgrammeType} onChange={(event) => changeCycleProgrammeType(event.target.value as ProgrammeType)}><option value="Academic">Academic programme</option><option value="Professional">Professional programme</option></select><small>{cycleProgrammeType === 'Academic' ? 'Applicants admitted to an academic programme start at 100 Level.' : 'Professional programmes do not use academic levels. Duration is configured on each programme.'}</small></label>{cycleProgrammeType === 'Professional' && <div className="form-label cycle-study-mode-field"><span>Professional programme durations</span><div className="cycle-professional-duration-list">{cycleProgrammeOptions.length ? cycleProgrammeOptions.map((item) => <span key={item.name}><b>{item.name}</b><small>{item.durationValue && item.durationUnit ? `${item.durationValue} ${item.durationUnit.toLowerCase()}` : 'Duration not configured'}</small></span>) : <small>No professional programmes are configured yet.</small>}</div></div>}<label className="form-label">{cycleProgrammeType === 'Academic' ? 'Academic session' : 'Intake session'}<select required value={cycleSession} onChange={(event) => setCycleSession(event.target.value)}>{academicSessions.map((session) => <option key={session} value={session}>{session}</option>)}</select></label><label className="form-label">Application deadline<input type="date" min={getInstitutionToday()} value={cycleDeadline} onChange={(event) => setCycleDeadline(event.target.value)}/></label><label className="form-label">Application fee<select value={feeType} onChange={(event) => setFeeType(event.target.value as 'Free' | 'Paid')}><option value="Free">Free application</option><option value="Paid">Paid application</option></select></label>{feeType === 'Paid' && <label className="form-label">Application form fee (NGN)<input type="number" min="1" step="1" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} placeholder="e.g. 25000"/></label>}<div className="form-label cycle-study-mode-field"><span id="cycle-study-mode-label">Study modes available to applicants</span><div role="group" aria-labelledby="cycle-study-mode-label" className="cycle-study-mode-options">{(['On-site', 'Virtual'] as const).map((mode) => <label className="cycle-study-mode-option" key={mode}><input type="checkbox" checked={availableStudyModes.includes(mode)} onChange={() => toggleStudyMode(mode)}/><span>{mode}</span></label>)}</div></div><div className="form-label cycle-programme-field"><div className="cycle-programme-heading"><span id="cycle-programme-label">Programmes applicants can choose</span><button type="button" className="text-link" onClick={() => setSelectedProgrammes(selectedProgrammes.length === cycleProgrammeOptions.length ? [] : cycleProgrammeOptions.map((item) => item.name))}>{selectedProgrammes.length === cycleProgrammeOptions.length ? 'Clear selection' : 'Select all'}</button></div><div className="cycle-programme-list" role="group" aria-labelledby="cycle-programme-label">{cycleProgrammeOptions.map((item) => <label className="cycle-programme-option" key={item.name}><input type="checkbox" checked={selectedProgrammes.includes(item.name)} onChange={() => toggleProgramme(item.name)}/><span>{item.name}{item.type === 'Professional' && item.durationValue && item.durationUnit ? `(${item.durationValue} ${item.durationUnit.toLowerCase()})` : ''}</span></label>)}</div>{cycleProgrammeOptions.length === 0 && <small>No {cycleProgrammeType.toLowerCase()} programmes configured. Add one in Academic structure first.</small>}</div><div className="form-label cycle-study-mode-field"><span id="cycle-required-fields-label">Applicant fields required for this cycle</span><div role="group" aria-labelledby="cycle-required-fields-label" className="cycle-study-mode-options">{([{ key: 'previousSchool', label: 'Previous school' }, { key: 'qualification', label: 'Entry qualification' }, { key: 'supportingDocument', label: 'Supporting document upload' }] as const).map(({ key, label }) => <label className="cycle-study-mode-option" key={key}><input type="checkbox" checked={requiredFields.includes(key)} onChange={() => toggleRequiredField(key)}/><span>{label}</span></label>)}</div><small>Unchecked fields are optional. Uploaded supporting documents must be PDF, JPG or PNG and no larger than 10 MB.</small></div><div className="modal-actions"><button className="button secondary" onClick={() => setCycleDialogOpen(false)} disabled={saving}>Cancel</button><button className="button primary" onClick={() => void createCycle()} disabled={saving}>{saving ? 'Creating...' : 'Create application link'} <Plus size={14}/></button></div></section></div>}
  </div>
}
