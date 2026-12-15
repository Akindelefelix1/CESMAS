import { authenticatedRequest, fetchApi } from '@/features/auth/api-auth'
import { applicantRequest } from './applicant-account-api'
import type { Applicant } from '@/mocks/data'
import type { AdmissionProgrammeOption, ApplicantField, ApplicationCycle, ProgrammeType, StudyMode } from './applicant-auth'

export type AdmissionApplication = Applicant & {
  email: string
  phone: string
  previousSchool: string
  qualification: string
  cycleId: string
  cycleTitle: string
  academicSession: string
  feeStatus: 'Not required' | 'Pending' | 'Paid'
  feeAmount: number
  currency: string
  supportingDocument?: { fileName: string; size: number } | null
  supportingDocumentRequired?: boolean
  requiredFields?: ApplicantField[]
}

export type AdmissionDashboard = {
  cycles: ApplicationCycle[]
  cycleTotal: number
  cyclePage: number
  cyclePageSize: number
  cycleTotalPages: number
  summary: { total: number; underReview: number; offers: number; documents: number; feesPending: number }
  programmes: string[]
  programmeOptions: AdmissionProgrammeOption[]
}
export type AdmissionApplicationPage = { applications: AdmissionApplication[]; total: number; page: number; pageSize: number; totalPages: number }
export type AdmissionSummary = { session: string | null; applications: number; awaitingReview: number }
export type PublicAdmissionCycle = ApplicationCycle & { isOpen: boolean; institutionName: string; programmeOptions: AdmissionProgrammeOption[] }
export type PublicApplicationPaymentStatus = Pick<AdmissionApplication, 'id' | 'status' | 'feeStatus' | 'feeAmount' | 'currency'>

type ApiError = { message?: string | string[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function loadAdmissionDashboard(query: { cyclePage: number; pageSize: number }): Promise<AdmissionDashboard> {
  const params = new URLSearchParams({ cyclePage: String(query.cyclePage), pageSize: String(query.pageSize) })
  return read(await authenticatedRequest(`/admissions?${params}`), 'Could not load admissions')
}

export async function loadAdmissionApplications(query: { page: number; pageSize: number; search?: string; status?: string }): Promise<AdmissionApplicationPage> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.status && query.status !== 'All applications') params.set('status', query.status)
  return read(await authenticatedRequest(`/admissions/applications?${params}`), 'Could not load admission applications')
}

export async function loadStudentApplications(): Promise<AdmissionApplication[]> {
  const result = await read<{ applications: AdmissionApplication[] }>(await authenticatedRequest('/admissions/my-application'), 'Could not load your admission status')
  return result.applications
}

export async function loadAdmissionSummary(session: string): Promise<AdmissionSummary> {
  const params = new URLSearchParams({ session })
  return read(await authenticatedRequest(`/admissions/summary?${params}`), 'Could not load admission summary')
}

export async function loadAdmissionReviewCount(): Promise<number> {
  const result = await read<{ count: number }>(await authenticatedRequest('/admissions/pending-count'), 'Could not load admission review count')
  return result.count
}

export async function searchAdmissionApplications(query: string): Promise<AdmissionApplication[]> {
  const params = new URLSearchParams({ q: query.trim() })
  const result = await read<{ applications: AdmissionApplication[] }>(await authenticatedRequest(`/admissions/search?${params}`), 'Could not search applications')
  return result.applications
}

export async function createAdmissionCycle(input: Omit<ApplicationCycle, 'id' | 'slug' | 'status'> & { programmeType: ProgrammeType }): Promise<ApplicationCycle> {
  return read(await authenticatedRequest('/admissions/cycles', { method: 'POST', body: JSON.stringify(input) }), 'Could not create the application link')
}

export async function updateAdmissionCycle(id: string, status: ApplicationCycle['status']): Promise<ApplicationCycle> {
  return read(await authenticatedRequest(`/admissions/cycles/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }), 'Could not update the application link')
}

export async function updateAdmissionApplication(id: string, status: Applicant['status']): Promise<AdmissionApplication> {
  return read(await authenticatedRequest(`/admissions/applications/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }), 'Could not update the application')
}

export async function loadAdmissionApplication(id: string): Promise<AdmissionApplication> {
  return read(await authenticatedRequest(`/admissions/applications/${encodeURIComponent(id)}`), 'Could not load the application')
}

export async function getPublicAdmissionCycle(slug: string): Promise<PublicAdmissionCycle> {
  return read(await fetchApi(`/admissions/public/cycles/${encodeURIComponent(slug)}`), 'Could not load this application link')
}

export async function submitAdmissionApplication(input: {
  slug: string
  name: string
  email: string
  phone: string
  programme: string
  studyMode: StudyMode
  previousSchool: string
  qualification: string
  supportingDocument: File | null
}): Promise<AdmissionApplication> {
  const { slug, supportingDocument, ...body } = input
  const form = new FormData()
  for (const [key, value] of Object.entries(body)) form.set(key, String(value))
  if (supportingDocument) form.set('supportingDocument', supportingDocument)
  return read(await applicantRequest(`/admissions/public/cycles/${encodeURIComponent(slug)}/applications`, {
    method: 'POST', body: form,
  }), 'Could not submit your application')
}

export async function uploadRequestedAdmissionDocument(applicationNumber: string, file: File): Promise<AdmissionApplication> {
  const form = new FormData()
  form.set('supportingDocument', file)
  return read(await applicantRequest(`/admissions/public/applicants/applications/${encodeURIComponent(applicationNumber)}/document`, {
    method: 'POST', body: form,
  }), 'Could not upload the requested document')
}

export async function loadApplicantAdmissionDocument(applicationNumber: string): Promise<{ blob: Blob; fileName: string; contentType: string }> {
  const response = await applicantRequest(`/admissions/public/applicants/applications/${encodeURIComponent(applicationNumber)}/document`)
  if (!response.ok) {
    const data = await response.json().catch(() => null) as ApiError | null
    throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `Could not open the document (${response.status}).`)
  }
  const contentDisposition = response.headers.get('Content-Disposition') ?? ''
  const encodedName = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  return { blob: await response.blob(), fileName: encodedName ? decodeURIComponent(encodedName) : 'application-document', contentType: response.headers.get('Content-Type')?.split(';')[0] ?? 'application/octet-stream' }
}

export async function downloadAdmissionDocument(applicationNumber: string): Promise<void> {
  const response = await authenticatedRequest(`/admissions/applications/${encodeURIComponent(applicationNumber)}/document`)
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { message?: string | string[] } | null
    throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `Could not download the document (${response.status}).`)
  }
  const blob = await response.blob()
  const contentDisposition = response.headers.get('Content-Disposition') ?? ''
  const encodedName = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const fileName = encodedName ? decodeURIComponent(encodedName) : 'application-document'
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export async function startAdmissionPayment(applicationNumber: string, email: string): Promise<{ checkoutUrl: string }> {
  return read(await fetchApi(`/admissions/public/applications/${encodeURIComponent(applicationNumber)}/payment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }), 'Could not start the application fee payment')
}

export async function loadPublicApplicationPaymentStatus(applicationNumber: string): Promise<PublicApplicationPaymentStatus> {
  return read(await fetchApi(`/admissions/public/applications/${encodeURIComponent(applicationNumber)}/payment-status`), 'Could not load application payment status')
}

export async function lookupPublicAdmissionApplication(applicationNumber: string, email: string): Promise<AdmissionApplication> {
  return read(await fetchApi('/admissions/public/applications/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ applicationNumber, email }) }), 'Could not find this application')
}
