export type GradingCategory = 'attendance' | 'assessment' | 'project' | 'exam' | 'other'
export type GradingCriterion = { id: string; name: string; category: GradingCategory; weight: number }
export type GradingScheme = { id: string; name: string; academicSession: string; programme: string; active: boolean; criteria: GradingCriterion[] }

export const gradingSchemesStorageKey = 'cesmas.grading-schemes.v1'
export const gradingSessions = ['2026/2027', '2025/2026', '2027/2028', '2028/2029']
const defaultScheme: GradingScheme = {
  id: 'DEFAULT-2026-2027', name: 'Standard grading scheme', academicSession: '2026/2027', programme: 'All programmes', active: true,
  criteria: [
    { id: 'attendance', name: 'Attendance', category: 'attendance', weight: 10 },
    { id: 'assessment', name: 'Continuous assessment', category: 'assessment', weight: 20 },
    { id: 'project', name: 'Projects and practicals', category: 'project', weight: 20 },
    { id: 'exam', name: 'Final examination', category: 'exam', weight: 50 },
  ],
}

export function getGradingSchemes(): GradingScheme[] {
  try {
    const saved = localStorage.getItem(gradingSchemesStorageKey)
    if (!saved) return [defaultScheme]
    const parsed: unknown = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed as GradingScheme[] : [defaultScheme]
  } catch { return [defaultScheme] }
}
export function saveGradingSchemes(schemes: GradingScheme[]): void {
  localStorage.setItem(gradingSchemesStorageKey, JSON.stringify(schemes))
}
export function getGradingScheme(academicSession: string, programme: string): GradingScheme | undefined {
  const schemes = getGradingSchemes().filter((scheme) => scheme.active && scheme.academicSession === academicSession)
  return schemes.find((scheme) => scheme.programme === programme) ?? schemes.find((scheme) => scheme.programme === 'All programmes')
}
export function getGradingWeight(academicSession: string, programme: string, category: GradingCategory): number {
  return getGradingScheme(academicSession, programme)?.criteria.find((criterion) => criterion.category === category)?.weight ?? 0
}
