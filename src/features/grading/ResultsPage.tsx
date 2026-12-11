import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Download, FileCheck2, RefreshCw } from 'lucide-react'
import type { Role } from '@/types'
import { PageHeading } from '@/shared/PageHeading'
import { loadGradingDashboard, loadTranscripts, type GradingDashboard, type TranscriptRecord } from './grading-api'
import './grading.css'

const pageSize = 25
const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`

export default function ResultsPage({ role }: { role: Role; actorName: string }) {
  const isStudent = role === 'Student'
  const [dashboard, setDashboard] = useState<GradingDashboard | null>(null)
  const [records, setRecords] = useState<TranscriptRecord[]>([])
  const [total, setTotal] = useState(0)
  const [session, setSession] = useState('All sessions')
  const [semester, setSemester] = useState('All semesters')
  const [status, setStatus] = useState('All statuses')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const canReview = dashboard?.permissions.canApprove ?? false

  const refresh = useCallback(async () => {
    try {
      const [grading, result] = await Promise.all([
        loadGradingDashboard(),
        loadTranscripts({ page, pageSize, ...(session !== 'All sessions' ? { academicSession: session } : {}), ...(semester !== 'All semesters' ? { semester } : {}), ...(!isStudent && status !== 'All statuses' ? { status } : {}) }),
      ])
      setError(''); setDashboard(grading); setRecords(result.records); setTotal(result.total)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load results and transcripts.') }
    finally { setLoading(false) }
  }, [page, session, semester, status, isStudent])

  // oxlint-disable-next-line react/set-state-in-effect -- The API response drives this page's loading and result state.
  useEffect(() => { void refresh() }, [refresh])
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const approvedCount = records.filter((item) => item.status === 'APPROVED').length
  const pendingCount = records.filter((item) => item.status === 'PENDING_APPROVAL' || item.status === 'AWAITING_APPROVAL_SETUP').length
  const withScores = useMemo(() => records.map((record) => {
    const scheme = dashboard?.schemes.find((item) => item.academicSession === record.course.academicSession && item.programme === record.course.programme && item.active)
      ?? dashboard?.schemes.find((item) => item.academicSession === record.course.academicSession && item.programme === 'All programmes' && item.active)
    const totalScore = scheme?.criteria.reduce((sum, criterion) => sum + (Number(record.scores[criterion.id]) || 0) * criterion.weight / 100, 0)
    return { ...record, totalScore }
  }), [records, dashboard])

  const exportPage = () => {
    const header = ['Student ID', 'Student name', 'Programme', 'Course code', 'Course title', 'Academic session', 'Semester', 'Credits', 'Weighted result', 'Status']
    const lines = withScores.map((item) => [item.studentId, item.studentName, item.programme, item.course.code, item.course.title, item.course.academicSession, item.course.semester, item.course.credits, item.totalScore?.toFixed(2) ?? '', item.status].map(csvCell).join(','))
    const blob = new Blob([[header.map(csvCell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `cesmas-results-page-${page}.csv`; anchor.click(); URL.revokeObjectURL(url)
  }

  return <div className="page results-page" aria-busy={loading}>
    <PageHeading eyebrow="ACADEMIC SERVICES" title="Results & transcripts" description={isStudent ? 'Review released results across your academic history.' : 'Review persisted course results, approval progress and student transcripts.'} actions={!isStudent && <Link className="button primary" to="/grading">Open grading system <ArrowRight size={14}/></Link>}/>
    <section className="results-summary-grid"><article className="card"><span>Total results</span><b>{total.toLocaleString()}</b><small>{session === 'All sessions' ? 'Across available academic sessions' : session}</small></article><article className="card"><span>Released on this page</span><b>{approvedCount}</b><small>Visible to students</small></article>{!isStudent && <article className="card"><span>Awaiting approval on this page</span><b>{pendingCount}</b><small>Requires configured reviewer stages</small></article>}</section>
    <section className="card transcript-panel"><div className="transcript-panel-head"><div><h2>{isStudent ? 'My transcript' : 'Student results'}</h2><p>{isStudent ? 'Only fully approved results are included.' : 'Results and approval states are loaded from the institution record.'}</p></div><div className="transcript-actions">{!isStudent && canReview && <Link className="button secondary small" to="/grading">Review results</Link>}<button className="button secondary small" onClick={exportPage} disabled={!records.length}><Download size={14}/> Export page</button><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh results" disabled={loading}><RefreshCw size={15}/></button></div></div>
      <div className="transcript-filters"><label>Academic session<select value={session} onChange={(event) => { setLoading(true); setError(''); setPage(1); setSession(event.target.value) }}><option>All sessions</option>{(dashboard?.sessions ?? []).map((item) => <option key={item}>{item}</option>)}</select></label><label>Semester<select value={semester} onChange={(event) => { setLoading(true); setError(''); setPage(1); setSemester(event.target.value) }}><option>All semesters</option><option>First semester</option><option>Second semester</option></select></label>{!isStudent && <label>Approval status<select value={status} onChange={(event) => { setLoading(true); setError(''); setPage(1); setStatus(event.target.value) }}><option>All statuses</option><option value="DRAFT">Draft</option><option value="AWAITING_APPROVAL_SETUP">Approval setup needed</option><option value="PENDING_APPROVAL">Pending approval</option><option value="APPROVED">Released</option></select></label>}</div>
      {error ? <div className="transcript-state transcript-error"><FileCheck2 size={20}/><b>Could not load transcripts</b><span>{error}</span><button className="button secondary small" onClick={() => { setLoading(true); setError(''); void refresh() }}>Try again</button></div> : loading ? <div className="transcript-state">Loading results from the institution API…</div> : !withScores.length ? <div className="transcript-state"><FileCheck2 size={22}/><b>{isStudent ? 'No results released yet' : 'No results match these filters'}</b><span>{isStudent ? 'Your approved course results will appear here after the final review stage.' : 'Course marks appear after they are saved in the grading system.'}</span></div> : <><div className="table-scroll"><table className="transcript-table"><thead><tr>{!isStudent && <th>STUDENT</th>}<th>COURSE</th><th>PROGRAMME</th><th>SESSION / SEMESTER</th><th>CREDITS</th><th>RESULT</th><th>STATUS</th></tr></thead><tbody>{withScores.map((item) => <tr key={item.id}>{!isStudent && <td><b>{item.studentName}</b><small>{item.studentId}</small></td>}<td><b>{item.course.code} · {item.course.title}</b></td><td>{item.programme}</td><td>{item.course.academicSession}<small>{item.course.semester}</small></td><td>{item.course.credits}</td><td><b>{item.status === 'APPROVED' ? item.totalScore === undefined ? '—' : `${item.totalScore.toFixed(1)}%` : '—'}</b></td><td><span className={`badge ${item.status === 'APPROVED' ? 'success' : item.status === 'PENDING_APPROVAL' ? 'pending' : 'neutral'}`}>{item.status.replaceAll('_', ' ').toLowerCase()}</span></td></tr>)}</tbody></table></div><footer className="transcript-pagination"><span>Showing {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total}</span><div><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>Previous</button><button className="button secondary small" disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</button></div></footer></>}
    </section>
  </div>
}
