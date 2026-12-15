import { fetchApi, saveApiAuth, sessionExpiryFromRefreshToken, type AuthResponse } from '@/features/auth/api-auth'
import { normalizeEmailAddress } from '@/shared/normalizeEmailAddress'
import type { AdmissionApplication } from './admissions-api'

export type ApplicantAccountSession = {
  accessToken: string
  refreshToken: string
  sessionExpiresAt?: string
  user: { id: string; email: string; name: string; role: 'Applicant' }
}

const applicantSessionKey = 'cesmas.applicant.auth.v1'
type ApiError = { message?: string | string[] }
export type AcceptedStudentActivation = { activated: true } | { activated: false; institutions: { id: string; name: string }[] }
let acceptedStudentActivation: { institutionId: string | null; promise: Promise<AcceptedStudentActivation> } | null = null

export function getApplicantAuth(): ApplicantAccountSession | null {
  try {
    const raw = localStorage.getItem(applicantSessionKey)
    if (!raw) return null
    const session = JSON.parse(raw) as ApplicantAccountSession
    if (!session.sessionExpiresAt) {
      session.sessionExpiresAt = sessionExpiryFromRefreshToken(session.refreshToken)
      if (Date.parse(session.sessionExpiresAt) <= Date.now()) { clearApplicantAuth(); return null }
      localStorage.setItem(applicantSessionKey, JSON.stringify(session))
    } else if (!Number.isFinite(Date.parse(session.sessionExpiresAt)) || Date.parse(session.sessionExpiresAt) <= Date.now()) {
      clearApplicantAuth()
      return null
    }
    return session
  } catch { return null }
}

export function saveApplicantAuth(session: ApplicantAccountSession): void {
  const sessionExpiresAt = session.sessionExpiresAt && Date.parse(session.sessionExpiresAt) > Date.now() ? session.sessionExpiresAt : sessionExpiryFromRefreshToken(session.refreshToken)
  localStorage.setItem(applicantSessionKey, JSON.stringify({ ...session, sessionExpiresAt }))
  window.dispatchEvent(new Event('cesmas-applicant-auth-change'))
}

export function clearApplicantAuth(): void {
  localStorage.removeItem(applicantSessionKey)
  window.dispatchEvent(new Event('cesmas-applicant-auth-change'))
}

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & ApiError) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (data === null) throw new Error(`${fallback}: the server returned an empty response.`)
  return data
}

export async function registerApplicantAccount(name: string, email: string, password: string): Promise<void> {
  await read(await fetchApi('/admissions/public/applicants/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email: normalizeEmailAddress(email), password }) }), 'Could not create applicant account')
}

export async function verifyApplicantAccount(email: string, code: string): Promise<ApplicantAccountSession> {
  const session = await read<ApplicantAccountSession>(await fetchApi('/admissions/public/applicants/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizeEmailAddress(email), code }) }), 'Could not verify applicant account')
  saveApplicantAuth(session)
  return session
}

export async function loginApplicantAccount(email: string, password: string): Promise<ApplicantAccountSession> {
  const session = await read<ApplicantAccountSession>(await fetchApi('/admissions/public/applicants/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizeEmailAddress(email), password }) }), 'Could not sign in')
  saveApplicantAuth(session)
  return session
}

export async function requestApplicantPasswordReset(email: string): Promise<void> {
  await read(await fetchApi('/admissions/public/applicants/password/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizeEmailAddress(email) }) }), 'Could not request a password reset')
}

export async function resetApplicantPassword(email: string, code: string, password: string): Promise<void> {
  await read(await fetchApi('/admissions/public/applicants/password/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizeEmailAddress(email), code, password }) }), 'Could not reset password')
}

export async function resendApplicantAccountVerification(email: string): Promise<void> {
  await read(await fetchApi('/admissions/public/applicants/resend-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizeEmailAddress(email) }) }), 'Could not resend verification code')
}

export async function applicantRequest(path: string, init: RequestInit = {}): Promise<Response> {
  let session = getApplicantAuth()
  if (!session) throw new Error('Sign in to your applicant account to continue.')
  const send = (token: string) => {
    const headers = new Headers(init.headers)
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    headers.set('Authorization', `Bearer ${token}`)
    return fetchApi(path, { ...init, headers })
  }
  let response = await send(session.accessToken)
  if (response.status === 401 && session.refreshToken) {
    const refresh = await fetchApi('/admissions/public/applicants/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: session.refreshToken }) })
    if (refresh.ok) {
      session = await refresh.json() as ApplicantAccountSession
      saveApplicantAuth(session)
      response = await send(session.accessToken)
    } else {
      clearApplicantAuth()
      throw new Error('Your applicant session expired. Sign in again to continue.')
    }
  }
  return response
}

export async function loadApplicantApplications(): Promise<AdmissionApplication[]> {
  return read(await applicantRequest('/admissions/public/applicants/applications'), 'Could not load your applications')
}

export function activateAcceptedStudentAccount(institutionId?: string): Promise<AcceptedStudentActivation> {
  const selectedInstitution = institutionId ?? null
  if (acceptedStudentActivation?.institutionId === selectedInstitution) return acceptedStudentActivation.promise
  let promise: Promise<AcceptedStudentActivation>
  promise = (async () => {
    const result = await read<AuthResponse | { institutions: { id: string; name: string }[] }>(await applicantRequest('/admissions/public/applicants/student-session', { method: 'POST', body: JSON.stringify(institutionId ? { institutionId } : {}) }), 'Could not open your student account')
    if ('accessToken' in result) {
      saveApiAuth(result)
      await signOutApplicant()
      return { activated: true as const }
    }
    return { activated: false as const, institutions: result.institutions }
  })().finally(() => { if (acceptedStudentActivation?.promise === promise) acceptedStudentActivation = null })
  acceptedStudentActivation = { institutionId: selectedInstitution, promise }
  return promise
}

export async function signOutApplicant(): Promise<void> {
  if (getApplicantAuth()) await applicantRequest('/admissions/public/applicants/logout', { method: 'POST' }).catch(() => undefined)
  clearApplicantAuth()
}
