import type { Applicant } from '@/mocks/data'
import { getAcademicStructure } from '@/features/academics/academic-structure'

export type StudyMode = 'On-site' | 'Virtual'
export type ApplicantField = 'previousSchool' | 'qualification' | 'supportingDocument'
export type ProgrammeType = 'Academic' | 'Professional'
export type ApplicationProgrammeType = ProgrammeType | 'Mixed'
export type AdmissionProgrammeOption = { name: string; type: ProgrammeType; durationValue?: number; durationUnit?: 'Weeks' | 'Months' }

export type ApplicationCycle = {
  id: string
  slug: string
  title: string
  academicSession: string
  closingDate: string
  status: 'Open' | 'Closed'
  programmeType: ApplicationProgrammeType
  programmes: string[]
  studyModes: StudyMode[]
  requiredFields: ApplicantField[]
  feeType: 'Free' | 'Paid'
  feeAmount: number
  currency: string
}

export type ApplicantSession = {
  applicationId: string
  name: string
  email: string
  phone: string
  programme: string
  studyMode: StudyMode
  submitted: string
  status: Applicant['status']
  cycleTitle: string
  cycleSlug: string
  feeStatus: 'Not required' | 'Pending' | 'Paid'
  feeAmount: number
  currency: string
}

const cyclesKey = 'cephas.application-cycles.v1'
export const applicationProgrammes = ['Computer Science', 'Medicine & Surgery', 'Nursing Science', 'Law', 'Accounting', 'Economics', 'Business Administration', 'Mass Communication', 'Electrical Engineering']

export function getAvailableApplicationProgrammes(): string[] {
  const configuredProgrammes = getAcademicStructure().programmes.map((programme) => programme.name.trim()).filter(Boolean)
  return configuredProgrammes.length ? [...new Set(configuredProgrammes)] : applicationProgrammes
}
const defaultCycle: ApplicationCycle = {
  id: 'CYC-2026-UG',
  slug: '2026-2027-undergraduate-admissions',
  title: 'Undergraduate admissions',
  academicSession: '2026/2027',
  closingDate: '2026-12-31',
  status: 'Open',
  programmeType: 'Academic',
  programmes: applicationProgrammes,
  studyModes: ['On-site'],
  requiredFields: ['previousSchool', 'qualification'],
  feeType: 'Free',
  feeAmount: 0,
  currency: 'NGN',
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

export function getApplicationCycles(): ApplicationCycle[] {
  const cycles = readJson<ApplicationCycle[] | null>(cyclesKey, null)
  return cycles ? cycles.map((cycle) => ({ ...cycle, programmeType: cycle.programmeType ?? 'Academic', feeType: cycle.feeType ?? 'Free', feeAmount: cycle.feeAmount ?? 0, currency: cycle.currency ?? 'NGN', studyModes: cycle.studyModes?.length ? cycle.studyModes : ['On-site'] })) : [defaultCycle]
}

export function getApplicationCycle(slug: string): ApplicationCycle | undefined {
  return getApplicationCycles().find((cycle) => cycle.slug === slug)
}

export function getInstitutionToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function isApplicationCycleOpen(cycle: ApplicationCycle): boolean {
  return cycle.status === 'Open' && cycle.closingDate >= getInstitutionToday()
}

export function getActiveApplicationCycle(): ApplicationCycle | undefined {
  return getApplicationCycles().find(isApplicationCycleOpen)
}

export function saveApplicationCycle(cycle: ApplicationCycle): ApplicationCycle[] {
  const cycles = [cycle, ...getApplicationCycles().filter((item) => item.id !== cycle.id)]
  localStorage.setItem(cyclesKey, JSON.stringify(cycles))
  return cycles
}

let legacyApplicantStorageCleared = false
export function getApplicantSession(): ApplicantSession | null {
  if (!legacyApplicantStorageCleared && typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem('cephas.applicant-accounts.v1')
      localStorage.removeItem('cephas.applicant-session.v1')
    } catch { /* Storage may be unavailable in private browsing contexts. */ }
    finally { legacyApplicantStorageCleared = true }
  }
  return null
}

