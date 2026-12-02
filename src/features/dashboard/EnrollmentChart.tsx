import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const enrollmentBySession = {
  '2026/2027': [
    { month: 'Jan', students: 16_120 }, { month: 'Feb', students: 16_340 },
    { month: 'Mar', students: 16_280 }, { month: 'Apr', students: 16_710 },
    { month: 'May', students: 16_650 }, { month: 'Jun', students: 16_980 },
    { month: 'Jul', students: 17_240 }, { month: 'Aug', students: 17_180 },
    { month: 'Sep', students: 17_720 }, { month: 'Oct', students: 18_010 },
    { month: 'Nov', students: 18_426 },
  ],
  '2025/2026': [
    { month: 'Jan', students: 14_620 }, { month: 'Feb', students: 14_850 },
    { month: 'Mar', students: 14_790 }, { month: 'Apr', students: 15_120 },
    { month: 'May', students: 15_080 }, { month: 'Jun', students: 15_360 },
    { month: 'Jul', students: 15_590 }, { month: 'Aug', students: 15_520 },
    { month: 'Sep', students: 16_020 }, { month: 'Oct', students: 16_480 },
    { month: 'Nov', students: 17_021 },
  ],
}

export type AcademicSession = keyof typeof enrollmentBySession

export default function EnrollmentChart({ session }: { session: AcademicSession }) {
  const data = enrollmentBySession[session]

  return (
    <div className="chart" role="img" aria-label={`Student enrolment trend for the ${session} academic session`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="enrol" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4169e1" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#4169e1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#edf0f5" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8b93a5' }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8b93a5' }} tickFormatter={(value: number) => `${(value / 1000).toFixed(0)}k`} domain={['dataMin - 500', 'dataMax + 500']} />
          <Tooltip formatter={(value) => [Number(value).toLocaleString(), 'Students']} />
          <Area type="monotone" dataKey="students" name="Students" stroke="#4169e1" strokeWidth={2.5} fill="url(#enrol)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
