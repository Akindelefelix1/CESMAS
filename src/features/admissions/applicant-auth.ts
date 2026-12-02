import type { Applicant } from '@/mocks/data'

export type ApplicationCycle = {
  id: string
  slug: string
  title: string
  academicSession: string
  closingDate: string
  status: 'Open' | 'Closed'
  programmes: string[]
}

export type ApplicantSession = {
  applicationId: string
  name: string
  email: string
  phone: string
  programme: string
  submitted: string
  status: Applicant['status']
  cycleTitle: string
  cycleSlug: string
}

type ApplicantAccount = ApplicantSession & {
  passwordHash: string
  previousSchool: string
  qualification: string
}

const cyclesKey = 'cephas.application-cycles.v1'
const accountsKey = 'cephas.applicant-accounts.v1'
const sessionKey = 'cephas.applicant-session.v1'
export const applicationProgrammes = ['Computer Science', 'Medicine & Surgery', 'Nursing Science', 'Law', 'Accounting', 'Economics', 'Business Administration', 'Mass Communication', 'Electrical Engineering']
const defaultCycle: ApplicationCycle = {
  id: 'CYC-2026-UG',
  slug: '2026-2027-undergraduate-admissions',
  title: 'Undergraduate admissions',
  academicSession: '2026/2027',
  closingDate: '2026-12-31',
  status: 'Open',
  programmes: applicationProgrammes,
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
  return cycles ?? [defaultCycle]
}

export function getApplicationCycle(slug: string): ApplicationCycle | undefined {
  return getApplicationCycles().find((cycle) => cycle.slug === slug)
}

export function saveApplicationCycle(cycle: ApplicationCycle): ApplicationCycle[] {
  const cycles = [cycle, ...getApplicationCycles().filter((item) => item.id !== cycle.id)]
  localStorage.setItem(cyclesKey, JSON.stringify(cycles))
  return cycles
}

export function getApplicantApplications(): Applicant[] {
  return readJson<ApplicantAccount[]>(accountsKey, []).map(({ applicationId, name, programme, submitted, status }) => ({ id: applicationId, name, programme, submitted, status }))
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
  previousSchool: string
  qualification: string
  password: string
  cycle: ApplicationCycle
}): Promise<{ ok: true; application: ApplicantSession } | { ok: false; message: string }> {
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const email = input.email.trim().toLowerCase()
  if (accounts.some((account) => account.email === email)) return { ok: false, message: 'An applicant account already exists for this email. Sign in to continue.' }
  if (input.cycle.status !== 'Open') return { ok: false, message: 'This application cycle is closed.' }
  if (!input.cycle.programmes.includes(input.programme)) return { ok: false, message: 'Choose a programme listed for this application cycle.' }
  const submitted = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())
  const id = `APP/27/${String(Date.now()).slice(-5)}`
  const application: ApplicantSession = {
    applicationId: id,
    name: input.name.trim(),
    email,
    phone: input.phone.trim(),
    programme: input.programme,
    submitted,
    status: 'Under review',
    cycleTitle: input.cycle.title,
    cycleSlug: input.cycle.slug,
  }
  const account: ApplicantAccount = { ...application, passwordHash: await hashPassword(input.password), previousSchool: input.previousSchool.trim(), qualification: input.qualification.trim() }
  localStorage.setItem(accountsKey, JSON.stringify([account, ...accounts]))
  return { ok: true, application }
}

export async function authenticateApplicant(emailInput: string, password: string): Promise<ApplicantSession | null> {
  const email = emailInput.trim().toLowerCase()
  const accounts = readJson<ApplicantAccount[]>(accountsKey, [])
  const account = accounts.find((item) => item.email === email)
  if (!account || account.passwordHash !== await hashPassword(password)) return null
  const { passwordHash: _passwordHash, previousSchool: _previousSchool, qualification: _qualification, ...session } = account
  return session
}

export function getApplicantSession(): ApplicantSession | null {
  return readJson<ApplicantSession | null>(sessionKey, null)
}

export function saveApplicantSession(session: ApplicantSession): void {
  localStorage.setItem(sessionKey, JSON.stringify(session))
}

export function clearApplicantSession(): void {
  localStorage.removeItem(sessionKey)
}

