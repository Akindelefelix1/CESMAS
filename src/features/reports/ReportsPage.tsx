import { useCallback, useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, ChartNoAxesCombined, ChevronLeft, ChevronRight, Download, Ellipsis, Eye, Play, Search, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import ActionDialog from '@/shared/ActionDialog'
import { useConfirmDialog } from '@/shared/ConfirmDialog'
import { deleteSavedReport, generateSavedReport, getSavedReport, loadReportAnalytics, loadReportAreas, loadReportSessions, loadSavedReports, type ReportAnalytics, type ReportArea, type ReportAreaOption, type ReportPermissions, type SavedReport, type SavedReportSummary } from './reports-api'
import './report-detail.css'

const fallbackSession = '2026/2027'
const formatDate = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}
const currencyCode = (value: string) => value.match(/^[A-Z]{3}/)?.[0] ?? ''
const reportReference = (id: string) => `RPT-${id.slice(0, 8).toUpperCase()}`

function downloadSnapshot(report: Pick<SavedReport, 'id' | 'name' | 'area' | 'academicSession' | 'owner' | 'snapshot'>) {
  const rows = [
    ['Report', report.name], ['Report ID', report.id], ['Area', report.area], ['Owner', report.owner], ['Academic session', report.academicSession], [],
    ['Metric', 'Value', 'Note'], ...report.snapshot.metrics.map((metric) => [metric.label, metric.value, metric.note]), [],
    ['Category', 'Value'], ...report.snapshot.chart.map((point) => [point.label, String(point.value)]),
  ]
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a'); link.href = url; link.download = `${report.area.toLowerCase().replaceAll(' ', '-')}-${report.academicSession}.csv`; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function ReportsPage() {
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const pageSize = 20
  const navigate = useNavigate()
  const [area, setArea] = useState<ReportArea>('Enrolment')
  const [session, setSession] = useState('')
  const [areas, setAreas] = useState<ReportAreaOption[]>([])
  const [sessions, setSessions] = useState<string[]>([])
  const [permissions, setPermissions] = useState<ReportPermissions>({ canCreate: false, canDelete: false, canExport: false })
  const [loadedAnalytics, setLoadedAnalytics] = useState<ReportAnalytics | null>(null)
  const [analyticsSession, setAnalyticsSession] = useState('')
  const [reports, setReports] = useState<SavedReportSummary[]>([])
  const [actionReport, setActionReport] = useState<SavedReportSummary | null>(null)
  const [totalReports, setTotalReports] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [savedLoading, setSavedLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [savedError, setSavedError] = useState('')
  const analyticsVersion = useRef(0)
  const savedVersion = useRef(0)
  const analytics = loadedAnalytics?.area === area && analyticsSession === session ? loadedAnalytics : null
  const analyticsLoading = Boolean(session && !analytics && !error)

  const refreshSaved = useCallback(async (requestedPage = page, search = query) => {
    const version = ++savedVersion.current
    setSavedLoading(true)
    setSavedError('')
    try {
      const result = await loadSavedReports({ page: requestedPage, search })
      if (version !== savedVersion.current) return
      if (requestedPage > Math.max(1, result.totalPages)) { setPage(Math.max(1, result.totalPages)); return }
      setReports(result.reports); setTotalReports(result.total)
      setPermissions(result.permissions)
    } catch (cause) {
      if (version === savedVersion.current) setSavedError(cause instanceof Error ? cause.message : 'Could not load saved reports.')
    } finally { if (version === savedVersion.current) setSavedLoading(false) }
  }, [page, query])

  useEffect(() => {
    let active = true
    void Promise.all([loadReportAreas(), loadReportSessions()]).then(([areaResult, availableSessions]) => {
      if (!active) return
      setAreas(areaResult.areas); setPermissions(areaResult.permissions); setSessions(availableSessions)
      const firstArea = areaResult.areas.find((item) => item.available)?.area ?? 'Enrolment'
      setArea(firstArea)
      setSession(availableSessions[0] ?? fallbackSession)
      setError('')
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not connect to the reports service.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session) return
    const version = ++analyticsVersion.current
    void loadReportAnalytics(area, session).then((result) => { if (version === analyticsVersion.current) { setLoadedAnalytics(result); setAnalyticsSession(session) } }).catch((cause: unknown) => {
      if (version === analyticsVersion.current) setError(cause instanceof Error ? cause.message : 'Could not load analytics.')
    })
    return () => { analyticsVersion.current += 1 }
  }, [area, session])
  useEffect(() => {
    const timer = window.setTimeout(() => { void refreshSaved(page, query) }, query ? 250 : 0)
    return () => { window.clearTimeout(timer); savedVersion.current += 1 }
  }, [page, query, refreshSaved])

  const chooseArea = (option: ReportAreaOption) => {
    if (!option.available) return
    setArea(option.area); setError('')
  }
  const generate = async () => {
    if (!permissions.canCreate || !analytics?.available || generating) return
    setGenerating(true)
    try {
      const report = await generateSavedReport(area, session)
      toast.success(`${report.name} generated and saved.`)
      await refreshSaved(1, query)
      navigate(`/reports/saved/${report.id}`, { state: { report } })
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not generate report.') }
    finally { setGenerating(false) }
  }
  const remove = async (report: SavedReportSummary) => {
    if (!permissions.canDelete) return
    if (!await confirm({ title: 'Delete saved report?', description: `Delete “${report.name}”? This action cannot be undone.`, confirmLabel: 'Delete report', destructive: true })) return
    try { await deleteSavedReport(report.id); toast.success('Saved report deleted.'); await refreshSaved(page, query) }
    catch (cause) { toast.error(cause instanceof Error ? cause.message : 'Could not delete saved report.') }
  }
  const exportCurrent = () => {
    if (!analytics || !permissions.canExport) return
    downloadSnapshot({ id: 'LIVE', name: `${area} report`, area, academicSession: session, owner: '', snapshot: analytics })
  }

  const chartData = analytics?.chart ?? []
  const currency = analytics?.metrics.find((metric) => metric.label === 'Collected')?.value ?? ''
  const chartCurrency = area === 'Finance' ? currencyCode(currency) : ''

  return <div className="page reports-page" aria-busy={loading}>{confirmDialog}<ActionDialog open={Boolean(actionReport)} title={actionReport ? 'Saved report actions' : 'Report actions'} description={actionReport?.name} onClose={() => setActionReport(null)} actions={actionReport ? [{ label: 'View report', icon: <Eye size={15}/>, onSelect: () => navigate(`/reports/saved/${actionReport.id}`) }, ...(permissions.canDelete ? [{ label: 'Delete report', icon: <Trash2 size={15}/>, destructive: true, disabled: savedLoading, onSelect: () => void remove(actionReport) }] : [])] : []}/>
    <PageHeading eyebrow="INSTITUTION" title="Reports & analytics" description="Explore live institutional data and generate reports for academic, financial, admissions and service activity." actions={<><button className="button secondary" disabled={!analytics?.available || !permissions.canExport} onClick={exportCurrent}><Download size={15}/> Export report</button><button className="button primary" disabled={!analytics?.available || !permissions.canCreate || generating || loading} onClick={() => void generate()}><Play size={15}/>{generating ? 'Generating…' : 'Generate report'}</button></>}/>
    {error && <div className="report-error" role="alert">{error}<button className="text-link" onClick={() => window.location.reload()}>Reload reports <ArrowRight size={14}/></button></div>}
    <section className="report-toolbar" aria-busy={loading}>
      <div className="segmented" role="tablist" aria-label="Analytics report area">{areas.map((option) => <button key={option.area} role="tab" aria-selected={area === option.area} aria-disabled={!option.available} title={option.available ? option.area : option.reason} disabled={!option.available} className={`${area === option.area ? 'selected' : ''}${!option.available ? ' unavailable' : ''}`} onClick={() => chooseArea(option)}>{option.area}{!option.available && <small>Unavailable</small>}</button>)}</div>
      <label className="report-session">Academic session<select className="select-small" value={session} onChange={(event) => { setSession(event.target.value); setError('') }} disabled={loading || !sessions.length}>{sessions.length ? sessions.map((value) => <option key={value}>{value}</option>) : <option>{fallbackSession}</option>}</select></label>
    </section>
    {analyticsLoading && <div className="report-empty" role="status">Loading {area.toLowerCase()} analytics…</div>}
    {analytics?.available && <section key={`${area}-${session}`} className="report-live-content" aria-live="polite" aria-busy={analyticsLoading}>
      <section className="metric-grid report-metrics">{analytics.metrics.map((metric, index) => <article className="metric-card report-metric-enter" key={metric.label} style={{ animationDelay: `${index * 55}ms` }}><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${['blue', 'green', 'amber', 'purple'][index % 4]}`}><ChartNoAxesCombined size={16}/></i></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></article>)}</section>
      <section className="card report-chart-card" aria-busy={analyticsLoading}><div className="card-head"><div><h2>{area} overview</h2><p>{analytics.description} · {session} · live data</p></div><span className="badge neutral">Updated {formatDate(analytics.generatedAt)}</span></div>
        {chartData.length ? <div className="report-chart report-chart-enter"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }}/><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => chartCurrency ? `${chartCurrency} ${value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}m` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : String(value)}/><Tooltip formatter={(value) => [Number(value).toLocaleString(), chartCurrency || 'Records']}/><Bar dataKey="value" fill="#4169e1" radius={[5, 5, 0, 0]} maxBarSize={48} isAnimationActive animationDuration={480}/></BarChart></ResponsiveContainer></div> : <div className="report-empty" role="status"><ChartNoAxesCombined size={22}/><b>No report data for this session yet</b><span>Records will appear here when they are available in the institution data source.</span></div>}
        <p className="report-note">Figures are calculated from institution records. The selected session is applied where the source data stores a session.</p>
      </section>
    </section>}
    {!loading && !analytics && !error && !analyticsLoading && <div className="report-empty" role="status">Select an available report area to load its analytics.</div>}
    {analytics && !analytics.available && <section className="card report-unavailable"><ChartNoAxesCombined size={24}/><h2>{area} reports are not connected</h2><p>{analytics.unavailableReason}</p>{area === 'Staff' && <a className="button primary" href="https://cephassuite.com/cephas-hr" target="_blank" rel="noopener noreferrer">Open Cephas HR <ArrowRight size={14}/></a>}</section>}
    <section className="card directory saved-reports" aria-busy={savedLoading}><div className="directory-head"><div><h2>Saved reports</h2><p>Generated snapshots saved for your institution.</p></div><span className="badge neutral">{totalReports} reports</span></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search saved reports" placeholder="Search report or owner" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label></div>
      {savedError && <div className="report-error" role="alert">{savedError}<button className="text-link" onClick={() => void refreshSaved(page, query)}>Retry <ArrowRight size={14}/></button></div>}
      <div className="table-scroll" aria-busy={savedLoading}><table><thead><tr><th>REPORT</th><th>OWNER</th><th>ACADEMIC SESSION</th><th>GENERATED</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{reports.map((report) => <tr key={report.id}><td><b>{report.name}</b><small title={report.id}>{reportReference(report.id)}</small></td><td>{report.owner}</td><td>{report.academicSession}</td><td>{formatDate(report.updated)}</td><td><span className="badge success">{report.status}</span></td><td><button className="button secondary small" aria-label={`Actions for ${report.name}`} disabled={savedLoading} onClick={() => setActionReport(report)}><Ellipsis size={14}/> Actions</button></td></tr>)}</tbody></table>{!savedLoading && !savedError && reports.length === 0 && <div className="empty">{query ? 'No saved reports match your search.' : 'No reports have been generated yet.'}</div>}</div>
      <div className="pagination"><span>Showing {reports.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, totalReports)} of {totalReports} reports</span><div><button className="button secondary small" disabled={page <= 1 || savedLoading} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= Math.max(1, Math.ceil(totalReports / pageSize)) || savedLoading} onClick={() => setPage((current) => current + 1)}>Next <ChevronRight size={15}/></button></div></div>
    </section>
  </div>
}

export function SavedReportDetailPage() {
  const { reportId = '' } = useParams()
  const navigate = useNavigate()
  const [report, setReport] = useState<SavedReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exportAllowed, setExportAllowed] = useState(false)
  useEffect(() => {
    let active = true
    void getSavedReport(reportId).then((value) => { if (active) setReport(value) }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load saved report.') }).finally(() => { if (active) setLoading(false) })
    void loadReportAreas().then((access) => { if (active) setExportAllowed(access.permissions.canExport) }).catch(() => { if (active) setExportAllowed(false) })
    return () => { active = false }
  }, [reportId])
  if (loading) return <div className="page" aria-busy={loading}><PageHeading eyebrow="SAVED REPORT" title="Loading report…" description="Opening the saved report snapshot."/></div>
  if (!report) return <div className="page" aria-busy={loading}><PageHeading eyebrow="SAVED REPORTS" title="Report unavailable" description={error || 'This saved report could not be loaded.'} actions={<button className="button secondary" onClick={() => navigate('/reports')}>Back to reports</button>}/></div>
  const snapshot = report.snapshot
  const reportCurrency = report.area === 'Finance' ? currencyCode(snapshot.metrics.find((metric) => metric.label === 'Collected')?.value ?? '') : ''
  return <div className="page saved-report-detail-page" aria-busy={loading}><PageHeading eyebrow={`${report.area.toUpperCase()} REPORT`} title={report.name} description={snapshot.description} actions={<><button className="button secondary" onClick={() => navigate('/reports')}><ChevronLeft size={15}/> All reports</button>{exportAllowed && <button className="button primary" onClick={() => downloadSnapshot(report)}><Download size={15}/> Export report</button>}</>}/>
    <section className="saved-report-meta card"><div><span>REPORT ID</span><b title={report.id}>{reportReference(report.id)}</b></div><div><span>OWNER</span><b>{report.owner}</b></div><div><span>GENERATED</span><b>{formatDate(report.updated)}</b></div><div><span>STATUS</span><b><i className="badge success">{report.status}</i></b></div><div><span>ACADEMIC SESSION</span><b>{report.academicSession}</b></div></section>
    <section className="metric-grid report-metrics">{snapshot.metrics.map((metric, index) => <article className="metric-card report-metric-enter" key={metric.label} style={{ animationDelay: `${index * 55}ms` }}><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${['blue', 'green', 'amber', 'purple'][index % 4]}`}><ChartNoAxesCombined size={16}/></i></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></article>)}</section>
    <section className="card report-chart-card saved-report-chart"><div className="card-head"><div><h2>{report.area} overview</h2><p>{snapshot.description} · {report.academicSession} · saved snapshot</p></div><span className="badge neutral">Generated {formatDate(report.updated)}</span></div>{snapshot.chart.length ? <div className="report-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={snapshot.chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }}/><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => reportCurrency ? `${reportCurrency} ${value >= 1000000 ? `${(value / 1000000).toFixed(1)}m` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : String(value)}/><Tooltip formatter={(value) => [Number(value).toLocaleString(), reportCurrency || 'Records']}/><Bar dataKey="value" fill="#4169e1" radius={[5, 5, 0, 0]} maxBarSize={48} isAnimationActive animationDuration={450}/></BarChart></ResponsiveContainer></div> : <div className="report-empty">No chart data was available when this snapshot was generated.</div>}</section>
  </div>
}
