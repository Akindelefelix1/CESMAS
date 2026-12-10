export type GradingCategory = 'attendance' | 'assessment' | 'project' | 'exam' | 'other'
export type GradingCriterion = { id: string; name: string; category: GradingCategory; weight: number }
export type GradingScheme = { id: string; name: string; academicSession: string; programme: string; active: boolean; criteria: GradingCriterion[] }
