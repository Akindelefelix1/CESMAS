import { authenticatedRequest, fetchApi, getApiAuth, saveApiAuth, type AuthResponse } from './api-auth'

export type InstitutionMember = { id: string; name: string; email: string; role: string; active: boolean }
export type InstitutionInvitation = { id: string; email: string; role: string; expiresAt: string; createdAt: string }
export type InstitutionDirectory = { members: InstitutionMember[]; invitations: InstitutionInvitation[]; totalMembers?: number; activeCount?: number; page?: number; pageSize?: number; totalPages?: number; totalInvitations?: number; invitationPage?: number; invitationPageSize?: number; invitationTotalPages?: number }

export async function loadInstitutionDirectory(query?: { page: number; pageSize: number; search: string; invitationPage: number }): Promise<InstitutionDirectory> {
  const params = query ? `?${new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize), search: query.search, invitationPage: String(query.invitationPage), invitationPageSize: String(query.pageSize) })}` : ''
  const response = await authenticatedRequest(`/auth/institution-members${params}`)
  const data = await response.json().catch(() => null) as InstitutionDirectory | { message?: string } | null
  if (!response.ok) throw new Error((data as { message?: string } | null)?.message ?? `Could not load institution members (${response.status}).`)
  return data as InstitutionDirectory
}

export async function inviteInstitutionMember(email: string, role: string): Promise<InstitutionInvitation> {
  const response = await authenticatedRequest('/auth/invitations', { method: 'POST', body: JSON.stringify({ email, role }) })
  const data = await response.json().catch(() => null) as InstitutionInvitation | { message?: string } | null
  if (!response.ok) throw new Error((data as { message?: string } | null)?.message ?? `Could not send invitation (${response.status}).`)
  return data as InstitutionInvitation
}

export async function resendInstitutionInvitation(id: string): Promise<InstitutionInvitation> {
  const response = await authenticatedRequest(`/auth/invitations/${encodeURIComponent(id)}/resend`, { method: 'POST' })
  const data = await response.json().catch(() => null) as InstitutionInvitation | { message?: string } | null
  if (!response.ok) throw new Error((data as { message?: string } | null)?.message ?? `Could not resend invitation (${response.status}).`)
  return data as InstitutionInvitation
}

export async function updateInstitutionMember(id: string, input: { role?: string; active?: boolean }): Promise<InstitutionMember> {
  const response = await authenticatedRequest(`/auth/institution-members/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) })
  const data = await response.json().catch(() => null) as InstitutionMember | { message?: string } | null
  if (!response.ok) throw new Error((data as { message?: string } | null)?.message ?? `Could not update member (${response.status}).`)
  return data as InstitutionMember
}

export async function acceptInstitutionInvitation(token: string, name: string, password: string): Promise<void> {
  let response: Response
  try { response = await fetchApi('/auth/invitations/accept', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, name, password }) }) }
  catch (error) { throw error instanceof Error ? error : new Error('Could not accept this invitation.') }
  const data = await response.json().catch(() => null) as (AuthResponse & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? 'Could not accept this invitation.')
  if (!data?.accessToken || !data.refreshToken || !data.user) throw new Error('The invitation response did not include a valid account session.')
  saveApiAuth(data)
}

export function getSignedInMemberId(): string | undefined { return getApiAuth()?.user.id }
