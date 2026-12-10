import { authenticatedRequest } from '@/features/auth/api-auth'

export type RoleMember = { id: string; name: string; email: string; role: string; active: boolean }
export type ManagedRole = { id: string; key: string; name: string; builtIn: boolean; users: RoleMember[] }

async function read<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => null) as (T & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  return data as T
}

export async function loadInstitutionRoles(): Promise<ManagedRole[]> {
  const result = await read<{ roles: ManagedRole[] }>(await authenticatedRequest('/auth/institution-roles'), 'Could not load institution roles')
  return result.roles
}

export async function createInstitutionRole(name: string): Promise<void> {
  await read(await authenticatedRequest('/auth/institution-roles', { method: 'POST', body: JSON.stringify({ name }) }), 'Could not create role')
}

export async function renameInstitutionRole(id: string, name: string): Promise<void> {
  await read(await authenticatedRequest(`/auth/institution-roles/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ name }) }), 'Could not rename role')
}

export async function deleteInstitutionRole(id: string): Promise<void> {
  await read(await authenticatedRequest(`/auth/institution-roles/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'Could not delete role')
}
