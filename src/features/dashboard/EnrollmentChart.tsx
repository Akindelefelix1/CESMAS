import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { loadReportAnalytics, type ReportAnalytics } from '@/features/reports/reports-api'

export type AcademicSession = string

export default function EnrollmentChart({ session, loadingSession = false }: { session: AcademicSession; loadingSession?: boolean }) {
  const [report, setReport] = useState<ReportAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setReport(null)
    setFailed(false)
    if (!session) {
      setLoading(false)
      return () => { active = false }
    }
    setLoading(true)
    void loadReportAnalytics('Enrolment', session).then((data) => {
      if (active) setReport(data)
    }).catch(() => {
      if (active) { setReport(null); setFailed(true) }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [session])

  if (!session) return <div className="chart chart-state" role="status">{loadingSession ? 'Loading academic sessions…' : 'No academic session is available.'}</div>
  if (loading && !report) return <div className="chart chart-state" role="status">Loading enrolment data…</div>
  if (failed) return <div className="chart chart-state" role="status">Enrolment data could not be loaded.</div>
  if (!report?.available || report.chart.length === 0) return <div className="chart chart-state" role="status">{report?.unavailableReason ?? `No student enrolment data is available for ${session}.`}</div>
  const data = report.chart.map((point) => ({ faculty: point.label, students: point.value }))
  return (
    <div className="chart" role="img" aria-label={`Student enrolment by faculty for the ${session} entry session`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#edf0f5" />
          <XAxis dataKey="faculty" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => value.toLocaleString()} />
          <Tooltip formatter={(value) => [Number(value).toLocaleString(), 'Students']} />
          <Bar dataKey="students" name="Students" fill="#4169e1" radius={[5, 5, 0, 0]} isAnimationActive animationDuration={450} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
