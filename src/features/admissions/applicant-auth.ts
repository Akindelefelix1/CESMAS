import type { Applicant } from '@/mocks/data'
import { getAcademicStructure } from '@/features/academics/academic-structure'

export type StudyMode = 'On-site' | 'Virtual'

export type ApplicationCycle = {
  id: string
  slug: string
  title: string
  academicSession: string
  closingDate: string
  status: 'Open' | 'Closed'
  programmes: string[]
  studyModes: StudyMode[]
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

type ApplicantAccount = ApplicantSession & {
  passwordHash: string
  previousSchool: string
  qualification: string
}

const cyclesKey = 'cephas.application-cycles.v1'
export const applicantAccountsStorageKey = 'cephas.applicant-accounts.v1'
const accountsKey = applicantAccountsStorageKey
const sessionKey = 'cephas.applicant-session.v1'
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
  programmes: applicationProgrammes,
  studyModes: ['On-site'],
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
  return cycles ? cycles.map((cycle) => ({ ...cycle, feeType: cycle.feeType ?? 'Free', feeAmount: cycle.feeAmount ?? 0, currency: cycle.currency ?? 'NGN', studyModes: cycle.studyModes?.length ? cycle.studyModes : ['On-site'] })) : [defaultCycle]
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

export function getApplicantApplications(): Applicant[] {
  return readJson<ApplicantAccount[]>(accountsKey, []).map(({ applicationId, name, programme, studyMode, submitted, status, feeStatus, feeAmount, currency }) => ({ id: applicationId, name, programme, studyMode: studyMode ?? 'On-site', submitted, status, feeStatus: feeStatus ?? 'Not required', feeAmount: feeAmount ?? 0, currency: currency ?? 'NGN' }))
}

export function updateApplicantApplicationStatus(applicationId: string, status: Applicant['status']): void {
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const account = accounts.find((item) => item.applicationId === applicationId)
  if (!account) return
  if (account.feeStatus === 'Pending' && status !== 'Payment required') return
  const updated = { ...account, status }
  localStorage.setItem(accountsKey, JSON.stringify(accounts.map((item) => item.applicationId === applicationId ? updated : item)))
  const session = getApplicantSession()
  if (session?.applicationId === applicationId) saveApplicantSession({ ...session, status })
}

async function hashPassword(password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function createApplicantAccount(input: {
  name: string
  email: string
  phone: string
  programme: string
  studyMode: StudyMode
  previousSchool: string
  qualification: string
  password: string
  cycle: ApplicationCycle
}): Promise<{ ok: true; application: ApplicantSession } | { ok: false; message: string }> {
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const email = input.email.trim().toLowerCase()
  if (accounts.some((account) => account.email === email)) return { ok: false, message: 'An applicant account already exists for this email. Sign in to continue.' }
  const cycle = getApplicationCycle(input.cycle.slug)
  if (!cycle || !isApplicationCycleOpen(cycle)) return { ok: false, message: 'This application cycle is closed.' }
  if (!cycle.programmes.includes(input.programme)) return { ok: false, message: 'Choose a programme listed for this application cycle.' }
  if (!cycle.studyModes.includes(input.studyMode)) return { ok: false, message: 'Choose an available study mode for this application.' }
  if (cycle.feeType === 'Paid' && (!Number.isFinite(cycle.feeAmount) || cycle.feeAmount <= 0)) return { ok: false, message: 'The application fee is not configured correctly. Contact the institution.' }
  const submitted = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())
  const id = `APP/27/${String(Date.now()).slice(-5)}`
  const feeAmount = cycle.feeType === 'Paid' ? cycle.feeAmount : 0
  const feeStatus = feeAmount > 0 ? 'Pending' as const : 'Not required' as const
  const application: ApplicantSession = {
    applicationId: id,
    name: input.name.trim(),
    email,
    phone: input.phone.trim(),
    programme: input.programme,
    studyMode: input.studyMode,
    submitted,
    status: feeStatus === 'Pending' ? 'Payment required' : 'Under review',
    cycleTitle: cycle.title,
    cycleSlug: cycle.slug,
    feeStatus,
    feeAmount,
    currency: cycle.currency || 'NGN',
  }
  const account: ApplicantAccount = { ...application, passwordHash: await hashPassword(input.password), previousSchool: input.previousSchool.trim(), qualification: input.qualification.trim() }
  localStorage.setItem(accountsKey, JSON.stringify([account, ...accounts]))
  return { ok: true, application }
}

export function completeApplicantApplicationPayment(applicationId: string): ApplicantSession | null {
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const account = accounts.find((item) => item.applicationId === applicationId)
  if (!account || account.feeStatus !== 'Pending' || account.feeAmount <= 0) return null
  const updated = { ...account, feeStatus: 'Paid' as const, status: 'Under review' as const }
  localStorage.setItem(accountsKey, JSON.stringify(accounts.map((item) => item.applicationId === applicationId ? updated : item)))
  const { passwordHash: _passwordHash, previousSchool: _previousSchool, qualification: _qualification, ...session } = updated
  return { ...session, studyMode: session.studyMode ?? 'On-site' }
}

export async function authenticateApplicant(emailInput: string, password: string): Promise<ApplicantSession | null> {
  const email = emailInput.trim().toLowerCase()
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const account = accounts.find((item) => item.email === email)
  if (!account || account.passwordHash !== await hashPassword(password)) return null
  const { passwordHash: _passwordHash, previousSchool: _previousSchool, qualification: _qualification, ...session } = account
  return { ...session, studyMode: session.studyMode ?? 'On-site', feeStatus: session.feeStatus ?? 'Not required', feeAmount: session.feeAmount ?? 0, currency: session.currency ?? 'NGN' }
}

export function getApplicantSession(): ApplicantSession | null {
  const savedSession = readJson<ApplicantSession | null>(sessionKey, null)
  if (!savedSession) return null
  const account = readJson<ApplicantAccount[]>(accountsKey, []).find((item) => item.applicationId === savedSession.applicationId)
  if (!account) return { ...savedSession, studyMode: savedSession.studyMode ?? 'On-site', feeStatus: savedSession.feeStatus ?? 'Not required', feeAmount: savedSession.feeAmount ?? 0, currency: savedSession.currency ?? 'NGN' }
  const { passwordHash: _passwordHash, previousSchool: _previousSchool, qualification: _qualification, ...latestSession } = account
  return { ...latestSession, studyMode: latestSession.studyMode ?? 'On-site', feeStatus: latestSession.feeStatus ?? 'Not required', feeAmount: latestSession.feeAmount ?? 0, currency: latestSession.currency ?? 'NGN' }
}

export function saveApplicantSession(session: ApplicantSession): void {
  localStorage.setItem(sessionKey, JSON.stringify(session))
}

export function clearApplicantSession(): void {
  localStorage.removeItem(sessionKey)
}

