export type AcademicUnit = { id: string; name: string; type: string; parentUnitId?: string }
export type AcademicDepartment = { id: string; name: string; unitId?: string }
export type AcademicProgramme = { id: string; name: string; departmentId?: string; unitId?: string }
export type AcademicStructure = { units: AcademicUnit[]; departments: AcademicDepartment[]; programmes: AcademicProgramme[] }

export const academicStructureStorageKey = 'cesmas.academic-structure.v1'
const emptyStructure: AcademicStructure = { units: [], departments: [], programmes: [] }

export function getAcademicStructure(): AcademicStructure {
  try {
    const saved = localStorage.getItem(academicStructureStorageKey)
    return saved ? { ...emptyStructure, ...JSON.parse(saved) as Partial<AcademicStructure> } : emptyStructure
  } catch {
    return emptyStructure
  }
}

export function saveAcademicStructure(structure: AcademicStructure): void {
  localStorage.setItem(academicStructureStorageKey, JSON.stringify(structure))
}
