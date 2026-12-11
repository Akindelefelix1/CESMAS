import { authenticatedRequest, getApiAuth } from '@/features/auth/api-auth'

export type AcademicUnit = { id: string; name: string; type: string; parentUnitId?: string }
export type AcademicDepartment = { id: string; name: string; unitId?: string }
export type AcademicProgramme = { id: string; name: string; departmentId?: string; unitId?: string; type?: 'Academic' | 'Professional'; durationValue?: number; durationUnit?: 'Weeks' | 'Months' }
export type AcademicStructure = { units: AcademicUnit[]; departments: AcademicDepartment[]; programmes: AcademicProgramme[] }
export type TeachingOptions = { lectureTitles: string[]; cohorts: string[]; locations: string[] }
export type AcademicStructureData = AcademicStructure & { tutorAssignments: ({ tutorUserId?: string; tutorName: string; programmes: string[]; fixedLectureTimes?: { id: string; title: string; programme: string; cohort: string; day: string; startTime: string; endTime: string; location: string }[] })[]; teachingOptions: TeachingOptions }

export const academicStructureStorageKey = 'cesmas.academic-structure.v1'
export const academicStructureChangedEvent = 'cesmas-academic-structure-change'
const tutorAssignmentsKey = 'cesmas.tutor-assignments.v1'
const emptyStructure: AcademicStructure = { units: [], departments: [], programmes: [] }
const emptyData: AcademicStructureData = { ...emptyStructure, tutorAssignments: [], teachingOptions: { lectureTitles: [], cohorts: [], locations: [] } }

function normalizeStructure(value: unknown): AcademicStructureData {
  if (!value || typeof value !== 'object') return emptyData
  const data = value as Partial<AcademicStructureData>
  return {
    units: Array.isArray(data.units) ? data.units : [],
    departments: Array.isArray(data.departments) ? data.departments : [],
    programmes: Array.isArray(data.programmes) ? data.programmes : [],
    tutorAssignments: Array.isArray(data.tutorAssignments) ? data.tutorAssignments : [],
    teachingOptions: data.teachingOptions && typeof data.teachingOptions === 'object' ? data.teachingOptions : emptyData.teachingOptions,
  }
}

export async function loadAcademicStructure(): Promise<AcademicStructureData> {
  const response = await authenticatedRequest('/auth/academic-structure')
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error((result as { message?: string } | null)?.message ?? `Could not load academic structure (${response.status}).`)
  const data = normalizeStructure(result)
  saveAcademicStructure(data)
  return data
}

export async function persistAcademicStructure(data: AcademicStructureData): Promise<AcademicStructureData> {
  const response = await authenticatedRequest('/auth/academic-structure', { method: 'PATCH', body: JSON.stringify(data) })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error((result as { message?: string } | null)?.message ?? `Could not save academic structure (${response.status}).`)
  const saved = normalizeStructure(result)
  saveAcademicStructure(saved)
  return saved
}

export function getAcademicStructure(): AcademicStructureData {
  try {
    const saved = localStorage.getItem(academicStructureStorageKey)
    if (!saved) return emptyData
    const parsed = JSON.parse(saved) as Partial<AcademicStructure> & { _ownerId?: string }
    const ownerId = getApiAuth()?.user.id
    if (parsed._ownerId !== ownerId) return emptyData
    return { ...emptyData, ...parsed }
  } catch {
    return emptyData
  }
}

export function saveAcademicStructure(structure: AcademicStructureData | AcademicStructure): void {
  const data = { ...emptyData, ...structure }
  localStorage.setItem(academicStructureStorageKey, JSON.stringify({ ...data, _ownerId: getApiAuth()?.user.id }))
  localStorage.setItem(tutorAssignmentsKey, JSON.stringify(data.tutorAssignments ?? []))
  window.dispatchEvent(new Event(academicStructureChangedEvent))
}
