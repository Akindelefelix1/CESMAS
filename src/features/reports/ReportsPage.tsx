import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, ChartNoAxesCombined, ChevronLeft, ChevronRight, Download, Eye, Play, Search, Trash2 } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeading } from '@/shared/PageHeading'
import './report-detail.css'

type ReportArea = 'Enrolment' | 'Finance' | 'Admissions' | 'Staff' | 'Academics' | 'Attendance' | 'Results' | 'Registration' | 'Library' | 'Research' | 'Communication' | 'Student services'
type SavedReport = { id: string; name: string; owner: string; updated: string; status: 'Ready' | 'Scheduled' | 'Draft'; area: ReportArea }

const areas: ReportArea[] = ['Enrolment', 'Finance', 'Admissions', 'Staff', 'Academics', 'Attendance', 'Results', 'Registration', 'Library', 'Research', 'Communication', 'Student services']
const analytics: Record<ReportArea, { description: string; metrics: { label: string; value: string; note: string }[]; chart: { label: string; value: number }[] }> = {
  Enrolment: { description: 'Student enrolment by faculty', metrics: [{ label: 'Total students', value: '18,426', note: 'current session' }, { label: 'Active students', value: '17,982', note: '97.6% of total' }, { label: 'Pending clearance', value: '284', note: 'requires follow-up' }, { label: 'Change from last session', value: '+8.2%', note: 'year over year' }], chart: [{ label: 'Computing', value: 4200 }, { label: 'Health', value: 3800 }, { label: 'Business', value: 3200 }, { label: 'Engineering', value: 2900 }, { label: 'Arts & other', value: 4326 }] },
  Finance: { description: 'Fee collection and outstanding balance by month', metrics: [{ label: 'Collected', value: '₦842.6m', note: 'current session' }, { label: 'Outstanding', value: '₦364.2m', note: 'across 6,214 students' }, { label: 'Transactions', value: '12,840', note: 'current session' }, { label: 'Reconciled', value: '98.4%', note: 'matched payments' }], chart: [{ label: 'Aug', value: 68 }, { label: 'Sep', value: 112 }, { label: 'Oct', value: 186 }, { label: 'Nov', value: 248 }, { label: 'Dec', value: 229 }] },
  Admissions: { description: 'Application progression through the admissions cycle', metrics: [{ label: 'Applications', value: '2,840', note: '2026/2027 cycle' }, { label: 'Under review', value: '428', note: 'awaiting decision' }, { label: 'Offers issued', value: '1,206', note: '42.5% of received' }, { label: 'Documents needed', value: '96', note: 'applicant follow-up' }], chart: [{ label: 'Received', value: 2840 }, { label: 'Screened', value: 2160 }, { label: 'Under review', value: 428 }, { label: 'Offers', value: 1206 }, { label: 'Accepted', value: 884 }] },
  Staff: { description: 'Staff headcount and distribution across the institution', metrics: [{ label: 'Staff members', value: '1,284', note: 'all departments' }, { label: 'Academic staff', value: '826', note: '64.3% of staff' }, { label: 'Non-academic staff', value: '458', note: '35.7% of staff' }, { label: 'On leave', value: '18', note: 'current requests' }], chart: [{ label: 'Academic', value: 826 }, { label: 'Registry', value: 148 }, { label: 'Finance', value: 104 }, { label: 'ICT', value: 86 }, { label: 'Other', value: 120 }] },
  Academics: { description: 'Academic structure, course delivery and programme coverage', metrics: [{ label: 'Programmes', value: '186', note: 'active and approved' }, { label: 'Departments', value: '42', note: 'across faculties' }, { label: 'Course offerings', value: '486', note: 'this session' }, { label: 'Teaching modes', value: '2', note: 'on-site and virtual' }], chart: [{ label: 'Computing', value: 62 }, { label: 'Health', value: 54 }, { label: 'Business', value: 48 }, { label: 'Engineering', value: 45 }, { label: 'Other', value: 71 }] },
  Attendance: { description: 'Class register completion and student attendance patterns', metrics: [{ label: 'Average attendance', value: '92.4%', note: 'closed registers' }, { label: 'Classes held', value: '3,428', note: 'this session' }, { label: 'Registers pending', value: '18', note: 'awaiting submission' }, { label: 'At-risk students', value: '284', note: 'below 75% attendance' }], chart: [{ label: 'Computing', value: 91 }, { label: 'Health', value: 94 }, { label: 'Business', value: 89 }, { label: 'Engineering', value: 92 }, { label: 'Other', value: 93 }] },
  Results: { description: 'Result submission, approval and student performance', metrics: [{ label: 'Courses graded', value: '284', note: 'this session' }, { label: 'Awaiting approval', value: '18', note: 'department review' }, { label: 'Published results', value: '216', note: 'available to students' }, { label: 'Pass rate', value: '84.6%', note: 'across published courses' }], chart: [{ label: 'A', value: 18 }, { label: 'B', value: 29 }, { label: 'C', value: 31 }, { label: 'D', value: 14 }, { label: 'F', value: 8 }] },
  Registration: { description: 'Course registration volume, approvals and exceptions', metrics: [{ label: 'Registered', value: '14,208', note: '77% of eligible students' }, { label: 'Awaiting approval', value: '642', note: 'adviser review' }, { label: 'Needs changes', value: '128', note: 'student action required' }, { label: 'Exceptions', value: '38', note: 'prerequisite checks' }], chart: [{ label: 'Submitted', value: 14208 }, { label: 'Approved', value: 12640 }, { label: 'Pending', value: 642 }, { label: 'Changes', value: 128 }, { label: 'Exceptions', value: 38 }] },
  Library: { description: 'Catalogue usage and digital resource availability', metrics: [{ label: 'Catalogue records', value: '24,680', note: 'books and journals' }, { label: 'Digital resources', value: '1,284', note: 'online access' }, { label: 'Loans active', value: '2,416', note: 'physical and digital' }, { label: 'Overdue returns', value: '38', note: 'follow-up required' }], chart: [{ label: 'Computing', value: 342 }, { label: 'Health', value: 318 }, { label: 'Business', value: 276 }, { label: 'Engineering', value: 204 }, { label: 'Other', value: 144 }] },
  Research: { description: 'Research projects, grants and publication activity', metrics: [{ label: 'Active projects', value: '146', note: 'institution-wide' }, { label: 'Grant applications', value: '28', note: 'under review' }, { label: 'Publications', value: '12', note: 'this session' }, { label: 'Projects due', value: '9', note: 'within 30 days' }], chart: [{ label: 'Computing', value: 38 }, { label: 'Health', value: 42 }, { label: 'Business', value: 24 }, { label: 'Engineering', value: 27 }, { label: 'Other', value: 15 }] },
  Communication: { description: 'Announcement volume and channel distribution', metrics: [{ label: 'Announcements', value: '28', note: 'this session' }, { label: 'Messages delivered', value: '18.4k', note: 'email and portal' }, { label: 'Delivery rate', value: '98.2%', note: 'recorded delivery' }, { label: 'Audiences reached', value: '12', note: 'groups and departments' }], chart: [{ label: 'Students', value: 14 }, { label: 'Lecturers', value: 6 }, { label: 'All staff', value: 4 }, { label: 'Departments', value: 3 }, { label: 'Other', value: 1 }] },
  'Student services': { description: 'Student support requests, deferments and counselling activity', metrics: [{ label: 'Open requests', value: '84', note: 'awaiting action' }, { label: 'Deferments', value: '26', note: 'under review' }, { label: 'Counselling sessions', value: '42', note: 'this session' }, { label: 'Resolved', value: '91.3%', note: 'of submitted requests' }], chart: [{ label: 'Counselling', value: 42 }, { label: 'Deferment', value: 26 }, { label: 'Guidance', value: 18 }, { label: 'Wellbeing', value: 14 }, { label: 'Other', value: 9 }] },
}

const initialReports: SavedReport[] = [
  { id: 'RPT-018', name: 'Student enrolment by faculty', owner: 'Registry', updated: '30 Nov 2026', status: 'Ready', area: 'Enrolment' },
  { id: 'RPT-017', name: 'Fee collection summary', owner: 'Finance', updated: '29 Nov 2026', status: 'Scheduled', area: 'Finance' },
  { id: 'RPT-016', name: 'Admissions funnel', owner: 'Registry', updated: '28 Nov 2026', status: 'Ready', area: 'Admissions' },
  { id: 'RPT-015', name: 'Staff distribution by department', owner: 'Human Resources', updated: '26 Nov 2026', status: 'Draft', area: 'Staff' },
]

const previousMetrics: Partial<Record<ReportArea, string[]>> = {
  Enrolment: ['17,021', '16,680', '310', '+6.7%'],
  Finance: ['₦789.0m', '₦372.0m', '11,560', '97.0%'],
  Admissions: ['2,540', '382', '1,020', '88'],
  Staff: ['1,224', '792', '432', '21'],
}

export default function ReportsPage() {
  const pageSize = 3
  const [area, setArea] = useState<ReportArea>('Enrolment')
  const [session, setSession] = useState('2026/2027')
  const [reports, setReports] = useState(initialReports)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const data = useMemo(() => analytics[area].chart.map((item) => ({ ...item, value: session === '2025/2026' ? Math.round(item.value * 0.92) : item.value })), [area, session])
  const metricValues = session === '2025/2026' ? previousMetrics[area] ?? analytics[area].metrics.map((metric) => metric.value) : analytics[area].metrics.map((metric) => metric.value)
  const filteredReports = reports.filter((report) => `${report.name} ${report.owner} ${report.id}`.toLowerCase().includes(query.trim().toLowerCase()) && (statusFilter === 'All statuses' || report.status === statusFilter))
  const pageCount = Math.max(1, Math.ceil(filteredReports.length / pageSize))
  const visibleReports = filteredReports.slice((page - 1) * pageSize, page * pageSize)

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
    toast.success('Report CSV downloaded')
  }
  const exportCurrent = () => downloadCsv(`${area.toLowerCase()}-${session}.csv`, [['Report', area], ['Academic session', session], ['Metric', 'Value', 'Note'], ...analytics[area].metrics.map((metric, index) => [metric.label, metricValues[index] ?? metric.value, metric.note]), [], ['Category', area === 'Finance' ? 'Value (NGN millions)' : 'Count'], ...data.map((item) => [item.label, String(item.value)])])
  const generate = () => {
    const report: SavedReport = { id: `RPT-${String(Date.now()).slice(-5)}`, name: `${area} report · ${session}`, owner: 'Adesuwa Okonkwo', updated: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()), status: 'Ready', area }
    setReports((current) => [report, ...current]); toast.success(`${area} report generated`)
  }
  const updateStatus = (id: string, status: SavedReport['status']) => {
    setReports((current) => current.map((report) => report.id === id ? { ...report, status } : report))
    toast.success(status === 'Scheduled' ? 'Report scheduled in this demo' : `Report marked ${status.toLowerCase()}`)
  }

  return <div className="page"><PageHeading eyebrow="INSTITUTION" title="Reports & analytics" description="Explore institutional performance and generate academic, financial, admissions and staff reports." actions={<><button className="button secondary" onClick={exportCurrent}><Download size={15}/> Export report</button><button className="button primary" onClick={generate}><Play size={15}/> Generate report</button></>} />
    <section className="report-toolbar"><div className="segmented" role="tablist" aria-label="Analytics report area">{areas.map((item) => <button key={item} role="tab" aria-selected={area === item} className={area === item ? 'selected' : ''} onClick={() => setArea(item)}>{item}</button>)}</div><label className="report-session">Academic session<select className="select-small" value={session} onChange={(event) => setSession(event.target.value)}><option>2026/2027</option><option>2025/2026</option></select></label></section>
    <section className="metric-grid report-metrics">{analytics[area].metrics.map((metric, index) => <div className="metric-card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${['blue', 'green', 'amber', 'purple'][index]}`}><ChartNoAxesCombined size={16}/></i></div><div className="metric-value">{metricValues[index] ?? metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></div>)}</section>
    <section className="card report-chart-card"><div className="card-head"><div><h2>{area} overview</h2><p>{analytics[area].description} · {session} · sample data</p></div><span className="badge neutral">Updated 1 Dec 2026</span></div><div className="report-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }}/><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => area === 'Finance' ? `₦${value}m` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : String(value)}/><Tooltip formatter={(value) => [Number(value).toLocaleString(), area === 'Finance' ? '₦ millions' : 'Records']}/><Bar dataKey="value" fill="#4169e1" radius={[5, 5, 0, 0]} maxBarSize={48}/></BarChart></ResponsiveContainer></div><p className="report-note">Reports use the sample institutional snapshot. Session comparison adjusts chart values for demonstration.</p></section>
    <section className="card directory saved-reports"><div className="directory-head"><div><h2>Saved reports</h2><p>Generate, search and manage reports for institutional teams.</p></div><span className="badge neutral">{filteredReports.length} reports</span></div>
      <div className="directory-controls"><label className="searchbox directory-search"><Search size={16}/><input aria-label="Search saved reports" placeholder="Search report, owner or ID" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }}/></label><select className="select-small" aria-label="Filter reports by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}><option>All statuses</option><option>Ready</option><option>Scheduled</option><option>Draft</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>REPORT</th><th>OWNER</th><th>LAST RUN</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{visibleReports.map((report) => <tr key={report.id}><td><b>{report.name}</b><small>{report.id}</small></td><td>{report.owner}</td><td>{report.updated}</td><td><select className="select-small" aria-label={`Status for ${report.name}`} value={report.status} onChange={(event) => updateStatus(report.id, event.target.value as SavedReport['status'])}><option>Ready</option><option>Scheduled</option><option>Draft</option></select></td><td><div className="row-actions"><button className="icon-button" aria-label={`View ${report.name}`} onClick={() => navigate(`/reports/saved/${report.id}`, { state: { report, session } })}><Eye size={15}/></button><button className="icon-button danger-icon" aria-label={`Delete ${report.name}`} onClick={() => { setReports((current) => current.filter((item) => item.id !== report.id)); setPage(1); toast.success('Saved report removed') }}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{visibleReports.length === 0 && <div className="empty">No saved reports match these filters. <button className="text-link" onClick={() => { setQuery(''); setStatusFilter('All statuses'); setPage(1) }}>Clear filters <ArrowRight size={14}/></button></div>}</div>
      <div className="pagination"><span>Showing {visibleReports.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, filteredReports.length)} of {filteredReports.length} reports</span><div><button className="button secondary small" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15}/> Previous</button><button className="button secondary small" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next <ChevronRight size={15}/></button></div></div>
    </section>
  </div>
}

export function SavedReportDetailPage() {
  const { reportId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as { report?: SavedReport; session?: string } | null
  const report = routeState?.report ?? initialReports.find((item) => item.id === reportId)
  const session = routeState?.session ?? '2026/2027'
  if (!report) return <div className="page"><PageHeading eyebrow="SAVED REPORTS" title="Report not found" description="This report is not available in the current sample dataset." actions={<button className="button secondary" onClick={() => navigate('/reports')}>Back to reports</button>}/></div>

  const reportData = analytics[report.area]
  const chartData = reportData.chart.map((item) => ({ ...item, value: session === '2025/2026' ? Math.round(item.value * 0.92) : item.value }))
  const metricValues = session === '2025/2026' ? previousMetrics[report.area] ?? reportData.metrics.map((metric) => metric.value) : reportData.metrics.map((metric) => metric.value)
  const exportReport = () => {
    const rows = [['Report', report.name], ['Report ID', report.id], ['Owner', report.owner], ['Academic session', session], [], ['Metric', 'Value', 'Note'], ...reportData.metrics.map((metric, index) => [metric.label, metricValues[index] ?? metric.value, metric.note]), [], ['Category', 'Value'], ...chartData.map((item) => [item.label, String(item.value)])]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `${report.id.toLowerCase()}-${session}.csv`; link.click(); URL.revokeObjectURL(url)
    toast.success('Report CSV downloaded')
  }
  return <div className="page saved-report-detail-page"><PageHeading eyebrow={`${report.area.toUpperCase()} REPORT`} title={report.name} description={reportData.description} actions={<><button className="button secondary" onClick={() => navigate('/reports')}><ChevronLeft size={15}/> All reports</button><button className="button primary" onClick={exportReport}><Download size={15}/> Export report</button></>}/>
    <section className="saved-report-meta card"><div><span>REPORT ID</span><b>{report.id}</b></div><div><span>OWNER</span><b>{report.owner}</b></div><div><span>LAST RUN</span><b>{report.updated}</b></div><div><span>STATUS</span><b><i className={`badge ${report.status === 'Ready' ? 'success' : report.status === 'Scheduled' ? 'pending' : 'neutral'}`}>{report.status}</i></b></div><div><span>ACADEMIC SESSION</span><b>{session}</b></div></section>
    <section className="metric-grid report-metrics">{reportData.metrics.map((metric, index) => <div className="metric-card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><i className={`metric-icon ${['blue', 'green', 'amber', 'purple'][index]}`}><ChartNoAxesCombined size={16}/></i></div><div className="metric-value">{metricValues[index] ?? metric.value}</div><div className="metric-foot"><span>{metric.note}</span></div></div>)}</section>
    <section className="card report-chart-card saved-report-chart"><div className="card-head"><div><h2 id="saved-report-title">{report.area} overview</h2><p>{reportData.description} · {session} · sample data</p></div><span className="badge neutral">Updated 1 Dec 2026</span></div><div className="report-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5"/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }}/><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => report.area === 'Finance' ? `₦${value}m` : value >= 1000 ? `${(value / 1000).toFixed(0)}k` : String(value)}/><Tooltip formatter={(value) => [Number(value).toLocaleString(), report.area === 'Finance' ? '₦ millions' : 'Records']}/><Bar dataKey="value" fill="#4169e1" radius={[5, 5, 0, 0]} maxBarSize={48}/></BarChart></ResponsiveContainer></div><p className="report-note">This saved report uses a sample institutional snapshot. Session comparison adjusts chart values for demonstration.</p></section>
  </div>
}
