import { authenticatedRequest } from '@/features/auth/api-auth'
import { accessPolicyChangedEvent, type AccessPolicy, type ModulePermission } from './system-modules'

async function parseAccessResponse(response: Response, fallback: string): Promise<AccessPolicy> {
  const data = await response.json().catch(() => null) as (AccessPolicy & { message?: string | string[] }) | null
  if (!response.ok) throw new Error(Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? `${fallback} (${response.status}).`)
  if (!data || typeof data.role !== 'string' || !Array.isArray(data.modules)) throw new Error('The access policy response is invalid.')
  return data
}

export async function loadCurrentAccessPolicy(): Promise<AccessPolicy> {
  return parseAccessResponse(await authenticatedRequest('/auth/access-policy'), 'Could not load your workspace access')
}

export async function loadRolePermissions(role: string): Promise<AccessPolicy> {
  const query = new URLSearchParams({ role })
  return parseAccessResponse(await authenticatedRequest(`/auth/role-permissions?${query.toString()}`), 'Could not load role permissions')
}

export async function saveRolePermissions(role: string, modules: ModulePermission[]): Promise<AccessPolicy> {
  const saved = await parseAccessResponse(await authenticatedRequest('/auth/role-permissions', { method: 'PATCH', body: JSON.stringify({ role, modules }) }), 'Could not save role permissions')
  window.dispatchEvent(new Event(accessPolicyChangedEvent))
  return saved
}
