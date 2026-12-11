import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, BriefcaseBusiness, FileCheck2, FileText, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { PageHeading } from '@/shared/PageHeading'
import { useDialogAccessibility } from '@/lib/useDialogAccessibility'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { deleteResearch, loadResearch, saveResearch, type ResearchKind, type ResearchRecord, type ResearchResponse, type ResearchStatus } from './research-api'
import './research-page.css'

const statuses: ResearchStatus[] = ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'COMPLETED', 'REJECTED']
const kinds: Array<{ value: ResearchKind; label: string }> = [{ value: 'PROJECT', label: 'Research project' }, { value: 'GRANT', label: 'Grant application' }, { value: 'PUBLICATION', label: 'Publication' }]
const label = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase())
const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))

export default function ResearchPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<ResearchResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [kind, setKind] = useState('All types')
  const [dialog, setDialog] = useState(false)
  const [selected, setSelected] = useState<ResearchRecord | null>(null)
  const [title, setTitle] = useState('')
  const [lead, setLead] = useState('')
  const [researchArea, setResearchArea] = useState('')
  const [details, setDetails] = useState('')
  const [recordKind, setRecordKind] = useState<ResearchKind>('PROJECT')
  const [recordStatus, setRecordStatus] = useState<ResearchStatus>('ACTIVE')
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const version = useRef(0)
  const dialogRef = useDialogAccessibility(dialog, () => !saving && setDialog(false))

  const refresh = useCallback(async () => {
    const current = ++version.current
    setLoading(true)
    setError('')
    try {
      const result = await loadResearch({ page, search, status, kind })
      if (current !== version.current) return
      if (page > Math.max(1, result.totalPages)) { setPage(Math.max(1, result.totalPages)); return }
      setData(result)
    } catch (cause) {
      if (current === version.current) { setData(null); setError(cause instanceof Error ? cause.message : 'Could not load research records.') }
    } finally { if (current === version.current) setLoading(false) }
  }, [kind, page, search, status])

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), search ? 250 : 0)
    return () => { window.clearTimeout(timer); version.current += 1 }
  }, [refresh, search])

  const openCreate = () => { setSelected(null); setTitle(''); setLead(''); setResearchArea(''); setDetails(''); setRecordKind('PROJECT'); setRecordStatus('ACTIVE'); setDialog(true) }
  const openEdit = (record: ResearchRecord) => { setSelected(record); setTitle(record.title); setLead(record.lead); setResearchArea(record.researchArea); setDetails(record.details); setRecordKind(record.kind); setRecordStatus(record.status); setDialog(true) }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (title.trim().length < 2 || lead.trim().length < 2 || researchArea.trim().length < 2) { toast.error('Enter the title, lead and research area.'); return }
    setSaving(true)
    try {
      await saveResearch({ title: title.trim(), lead: lead.trim(), researchArea: researchArea.trim(), details: details.trim(), kind: recordKind, status: recordStatus }, selected?.id)
      setDialog(false); setPage(1); toast.success(selected ? 'Research record updated.' : 'Research record created.')
      if (page !== 1) setPage(1); else await refresh()
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not save research record.') }
    finally { setSaving(false) }
  }

  const remove = async (record: ResearchRecord) => {
    if (!await confirm({ title: 'Delete research record?', description: `Delete ${record.title}? This action cannot be undone.`, confirmLabel: 'Delete record', destructive: true })) return
    setSaving(true)
    try { await deleteResearch(record.id); toast.success('Research record deleted.'); await refresh() }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not delete research record.') }
    finally { setSaving(false) }
  }

  const exportCsv = async () => {
    setSaving(true)
    try {
      const all: ResearchRecord[] = []
      let current = 1
      let pages = 1
      do { const result = await loadResearch({ page: current, search, status, kind }); all.push(...result.records); pages = result.totalPages; current += 1 } while (current <= pages)
      const csv = [['Reference', 'Type', 'Title', 'Lead', 'Research area', 'Status', 'Last updated'], ...all.map((item) => [item.reference, item.kind, item.title, item.lead, item.researchArea, item.status, dateLabel(item.updatedAt)])].map((row) => row.map((value) => { const safe = /^[=+@\-\t\r]/.test(String(value)) ? `'${value}` : value; return `"${String(safe).replaceAll('"', '""')}"` }).join(',')).join('\r\n')
      const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a'); anchor.href = objectUrl; anchor.download = 'research-records.csv'; anchor.click(); URL.revokeObjectURL(objectUrl)
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not export research records.') }
    finally { setSaving(false) }
  }

  const counts = data?.counts
  return <div className="page research-page" aria-busy={loading}>{confirmDialog}
    <PageHeading eyebrow="INSTITUTION" title="Research" description="Track research projects, grant applications, publications and supervisors." actions={<><button className="button secondary" onClick={() => navigate('/reports')}><ArrowRight size={15}/> View institutional reports</button><button className="button secondary" disabled={loading || saving} onClick={() => void exportCsv()}><FileText size={15}/> Export</button>{data?.permissions.canCreate && <button className="button primary" disabled={loading || saving} onClick={openCreate}><Plus size={16}/> Add research record</button>}</>}/>
    {error && <div className="research-error" role="alert">{error}<button className="button secondary small" onClick={() => void refresh()}>Try again</button></div>}
    <section className="research-metrics" aria-busy={loading}><article className="metric-card"><div className="metric-top"><span>Active projects</span><i className="metric-icon blue"><BriefcaseBusiness size={16}/></i></div><div className="metric-value">{loading && !data ? <span className="metric-loading"/> : counts?.activeProjects ?? 0}</div><div className="metric-foot">{counts?.projects ?? '—'} project records</div></article><article className="metric-card"><div className="metric-top"><span>Grant applications</span><i className="metric-icon purple"><ArrowRight size={16}/></i></div><div className="metric-value">{loading && !data ? <span className="metric-loading"/> : counts?.grantsUnderReview ?? 0}</div><div className="metric-foot">under review · {counts?.grants ?? 0} grant records</div></article><article className="metric-card"><div className="metric-top"><span>Publications</span><i className="metric-icon green"><FileCheck2 size={16}/></i></div><div className="metric-value">{loading && !data ? <span className="metric-loading"/> : counts?.publications ?? 0}</div><div className="metric-foot">publication records</div></article></section>
    <section className="card research-workspace"><div className="research-workspace-head"><div><h2>Research workspace</h2><p>Manage research records and their current status.</p></div><button className="text-link" disabled={loading || saving} onClick={() => { setSearch(''); setStatus('All statuses'); setKind('All types'); setPage(1) }}>Clear filters <X size={14}/></button></div><div className="research-controls"><label className="searchbox"><Search size={16}/><input aria-label="Search research records" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search research, ID or details"/></label><select className="select-small" aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option>All statuses</option>{statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select><select className="select-small" aria-label="Filter by record type" value={kind} onChange={(event) => { setKind(event.target.value); setPage(1) }}><option>All types</option>{kinds.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
      <div className="research-table-wrap"><table><thead><tr><th>RECORD</th><th>LEAD / RESEARCH AREA</th><th>LAST UPDATED</th><th>STATUS</th><th aria-label="Actions"/></tr></thead><tbody>{data?.records.map((record) => <tr key={record.id}><td><button className="research-record-title" disabled={!data.permissions.canCreate} onClick={() => openEdit(record)}>{record.title}</button><small>{record.reference} · {label(record.kind)}</small></td><td><b>{record.lead}</b><small>{record.researchArea}</small></td><td>{dateLabel(record.updatedAt)}</td><td><span className={`research-status ${record.status.toLowerCase()}`}>{label(record.status)}</span></td><td><div className="research-row-actions">{data.permissions.canCreate && <button className="button secondary small" onClick={() => openEdit(record)}>Edit</button>}{data.permissions.canDelete && <button className="icon-button danger-icon" aria-label={`Delete ${record.title}`} disabled={saving} onClick={() => void remove(record)}><Trash2 size={15}/></button>}</div></td></tr>)}</tbody></table>{loading && !data ? <div className="research-empty" role="status">Loading research records…</div> : data?.records.length ? null : <div className="research-empty"><b>{error ? 'Research records unavailable' : 'No research records found'}</b><span>{error || (search || status !== 'All statuses' || kind !== 'All types' ? 'Adjust your filters and try again.' : 'Add a research project, grant application or publication to get started.')}</span></div>}</div>
      <div className="research-pagination"><span>Showing {data?.total ? (page - 1) * (data?.pageSize ?? 24) + 1 : 0}–{Math.min(page * (data?.pageSize ?? 24), data?.total ?? 0)} of {data?.total ?? 0} records</span><div><button className="button secondary small" disabled={page <= 1 || loading || saving} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button className="button secondary small" disabled={page >= (data?.totalPages ?? 1) || loading || saving} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
    </section>
    {dialog && <div className="modal-backdrop" onClick={() => !saving && setDialog(false)}><form ref={dialogRef as React.RefObject<HTMLFormElement>} className="modal research-dialog" role="dialog" aria-modal="true" aria-labelledby="research-dialog-title" onSubmit={(event) => void save(event)} onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><h2 id="research-dialog-title">{selected ? 'Edit research record' : 'Add research record'}</h2><p>Record a project, grant application or publication.</p></div><button type="button" className="icon-button" disabled={saving} aria-label="Close dialog" onClick={() => setDialog(false)}><X size={18}/></button></div><label className="form-label">Record type<select value={recordKind} onChange={(event) => setRecordKind(event.target.value as ResearchKind)}>{kinds.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="form-label">Title<input required minLength={2} maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Research title"/></label><div className="research-form-grid"><label className="form-label">Lead researcher<input required minLength={2} maxLength={180} value={lead} onChange={(event) => setLead(event.target.value)} placeholder="Name of lead researcher"/></label><label className="form-label">Research area<input required minLength={2} maxLength={180} value={researchArea} onChange={(event) => setResearchArea(event.target.value)} placeholder="Faculty or research area"/></label></div><label className="form-label">Status<select disabled={Boolean(selected) && !data?.permissions.canApprove} aria-describedby={selected && !data?.permissions.canApprove ? 'research-status-help' : undefined} value={recordStatus} onChange={(event) => setRecordStatus(event.target.value as ResearchStatus)}>{statuses.filter((value) => Boolean(selected) || data?.permissions.canApprove || (value !== 'COMPLETED' && value !== 'REJECTED')).map((value) => <option key={value} value={value}>{label(value)}</option>)}</select>{selected && !data?.permissions.canApprove && <span id="research-status-help" className="research-optional">Only users with approval access can change status.</span>}</label><label className="form-label">Details <span className="research-optional">Optional</span><textarea maxLength={5000} rows={4} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Summary, funding information, citation or notes"/></label><div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={() => setDialog(false)}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Saving…' : selected ? 'Save changes' : 'Create record'}</button></div></form></div>}
  </div>
}
